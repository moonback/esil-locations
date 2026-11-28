import "server-only";
import { prisma } from "@/lib/db/prisma";
import { sanitizeRichText } from "@/lib/security/sanitize";
import { type CategoryFormValues } from "@/lib/validation/admin";
import { uniqueSlug } from "./slug";

export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  position: number;
  isVisible: boolean;
  productCount: number;
  children: CategoryNode[];
};

type FlatCategory = Omit<CategoryNode, "children">;

/** Construit l'arbre et cumule le nombre de produits des sous-catégories. */
export function buildCategoryTree(flat: FlatCategory[]): CategoryNode[] {
  const nodes = new Map<string, CategoryNode>(flat.map((c) => [c.id, { ...c, children: [] }]));
  const roots: CategoryNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  const sortRec = (list: CategoryNode[]): number => {
    list.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "fr"));
    let sum = 0;
    for (const n of list) {
      n.productCount += sortRec(n.children);
      sum += n.productCount;
    }
    return sum;
  };
  sortRec(roots);
  return roots;
}

/** Identifiants d'une catégorie et de toutes ses descendantes. */
export function collectDescendantIds(flat: { id: string; parentId: string | null }[], rootId: string): string[] {
  const byParent = new Map<string, string[]>();
  for (const c of flat) {
    if (!c.parentId) continue;
    byParent.set(c.parentId, [...(byParent.get(c.parentId) ?? []), c.id]);
  }
  const out: string[] = [];
  const stack = [rootId];
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.pop() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    stack.push(...(byParent.get(id) ?? []));
  }
  return out;
}

async function flatCategories(onlyVisible: boolean): Promise<FlatCategory[]> {
  const rows = await prisma.category.findMany({
    where: onlyVisible ? { isVisible: true } : undefined,
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      parentId: true,
      position: true,
      isVisible: true,
      _count: { select: { products: { where: { status: "PUBLISHED" } } } },
    },
  });
  return rows.map(({ _count, ...c }) => ({ ...c, productCount: _count.products }));
}

export async function getPublicCategoryTree(): Promise<CategoryNode[]> {
  const flat = await flatCategories(true);
  // Une catégorie visible dont le parent est masqué remonte à la racine.
  const ids = new Set(flat.map((c) => c.id));
  return buildCategoryTree(flat.map((c) => ({ ...c, parentId: c.parentId && ids.has(c.parentId) ? c.parentId : null })));
}

export async function getAdminCategoryTree(): Promise<CategoryNode[]> {
  return buildCategoryTree(await flatCategories(false));
}

export async function getCategoryBySlug(slug: string) {
  return prisma.category.findFirst({
    where: { slug, isVisible: true },
    include: { parent: { select: { id: true, name: true, slug: true, isVisible: true } } },
  });
}

export async function getCategoryWithDescendants(categoryId: string): Promise<string[]> {
  const flat = await prisma.category.findMany({ where: { isVisible: true }, select: { id: true, parentId: true } });
  return collectDescendantIds(flat, categoryId);
}

/** Fil d'Ariane d'une catégorie (de la racine vers la catégorie). */
export async function getCategoryTrail(categoryId: string | null): Promise<{ name: string; slug: string }[]> {
  const trail: { name: string; slug: string }[] = [];
  let currentId = categoryId;
  for (let depth = 0; currentId && depth < 10; depth += 1) {
    const c = await prisma.category.findUnique({ where: { id: currentId }, select: { name: true, slug: true, parentId: true, isVisible: true } });
    if (!c) break;
    if (c.isVisible) trail.unshift({ name: c.name, slug: c.slug });
    currentId = c.parentId;
  }
  return trail;
}

// --- Administration ----------------------------------------------------------

export class CategoryError extends Error {}

async function assertNoCycle(categoryId: string, parentId: string | null): Promise<void> {
  if (!parentId) return;
  if (parentId === categoryId) throw new CategoryError("Une catégorie ne peut pas être son propre parent.");
  const flat = await prisma.category.findMany({ select: { id: true, parentId: true } });
  if (collectDescendantIds(flat, categoryId).includes(parentId)) {
    throw new CategoryError("Impossible : la catégorie parente choisie est une sous-catégorie de celle-ci.");
  }
}

export async function createCategory(values: CategoryFormValues) {
  if (values.parentId && !(await prisma.category.findUnique({ where: { id: values.parentId } }))) {
    throw new CategoryError("Catégorie parente introuvable.");
  }
  const slug = values.slug
    ? await ensureSlugAvailable(values.slug)
    : await uniqueSlug(values.name, async (s) => Boolean(await prisma.category.findUnique({ where: { slug: s } })));
  return prisma.category.create({
    data: {
      name: values.name,
      slug,
      description: values.description ?? null,
      seoContent: values.seoContent ? sanitizeRichText(values.seoContent) : null,
      metaTitle: values.metaTitle ?? null,
      metaDescription: values.metaDescription ?? null,
      position: values.position,
      isVisible: values.isVisible,
      parentId: values.parentId ?? null,
    },
  });
}

async function ensureSlugAvailable(slug: string, exceptId?: string): Promise<string> {
  const existing = await prisma.category.findUnique({ where: { slug } });
  if (existing && existing.id !== exceptId) throw new CategoryError(`Le slug « ${slug} » est déjà utilisé.`);
  return slug;
}

export async function updateCategory(id: string, values: CategoryFormValues) {
  const current = await prisma.category.findUnique({ where: { id } });
  if (!current) throw new CategoryError("Catégorie introuvable.");
  await assertNoCycle(id, values.parentId ?? null);
  const slug = values.slug ? await ensureSlugAvailable(values.slug, id) : current.slug;
  const updated = await prisma.category.update({
    where: { id },
    data: {
      name: values.name,
      slug,
      description: values.description ?? null,
      seoContent: values.seoContent ? sanitizeRichText(values.seoContent) : null,
      metaTitle: values.metaTitle ?? null,
      metaDescription: values.metaDescription ?? null,
      position: values.position,
      isVisible: values.isVisible,
      parentId: values.parentId ?? null,
    },
  });
  // Changement de slug : redirection 301 automatique de l'ancienne URL.
  if (current.slug !== slug) {
    await upsertAutoRedirect(`/catalogue/${current.slug}`, `/catalogue/${slug}`);
  }
  return updated;
}

/** Suppression : produits détachés (catégorie nulle), sous-catégories remontées au parent. */
export async function deleteCategory(id: string) {
  const current = await prisma.category.findUnique({ where: { id }, include: { _count: { select: { products: true } } } });
  if (!current) throw new CategoryError("Catégorie introuvable.");
  await prisma.$transaction([
    prisma.category.updateMany({ where: { parentId: id }, data: { parentId: current.parentId } }),
    prisma.category.delete({ where: { id } }),
  ]);
  return { detachedProducts: current._count.products };
}

/** Réordonne une liste de catégories sœurs (positions 0, 10, 20…). */
export async function reorderCategories(orderedIds: string[]) {
  await prisma.$transaction(orderedIds.map((id, index) => prisma.category.update({ where: { id }, data: { position: index * 10 } })));
}

export async function upsertAutoRedirect(fromPath: string, toPath: string) {
  if (fromPath === toPath) return;
  // Évite les chaînes : les redirections qui pointaient vers fromPath pointent désormais vers toPath.
  await prisma.$transaction([
    prisma.redirect.updateMany({ where: { toPath: fromPath }, data: { toPath } }),
    prisma.redirect.deleteMany({ where: { fromPath: toPath } }),
    prisma.redirect.upsert({
      where: { fromPath },
      update: { toPath, statusCode: 301 },
      create: { fromPath, toPath, statusCode: 301, note: "Créée automatiquement (changement de slug)" },
    }),
  ]);
}
