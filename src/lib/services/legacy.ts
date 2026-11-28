import "server-only";
import { prisma } from "@/lib/db/prisma";
import { slugify } from "@/lib/utils/text";

/**
 * Résout une ancienne URL de catégorie WooCommerce (/categorie-produit/a/b/,
 * /type-materiel/a/b/…) : on cherche le segment le plus profond correspondant
 * à un slug actuel ou à un ancien slug de catégorie.
 */
export async function resolveLegacyCategoryPath(segments: string[]): Promise<string> {
  const clean = segments.map((s) => slugify(decodeURIComponent(s))).filter((s) => s && s !== "page" && !/^\d+$/.test(s));
  for (let i = clean.length - 1; i >= 0; i -= 1) {
    const slug = clean[i] as string;
    const category = await prisma.category.findFirst({
      where: { isVisible: true, OR: [{ slug }, { legacySlug: slug }] },
      orderBy: { parentId: { sort: "desc", nulls: "last" } },
      select: { slug: true },
    });
    if (category) return `/catalogue/${category.slug}`;
  }
  return "/catalogue";
}

/** Ancienne image /wp-content/uploads/… → image importée (référencement Google Images). */
export async function resolveLegacyUpload(pathname: string): Promise<string | null> {
  const image = await prisma.productImage.findFirst({
    where: { status: "READY", sourceUrl: { endsWith: pathname } },
    select: { url: true },
  });
  return image?.url ?? null;
}

const LEGACY_CATEGORY_PREFIXES = ["/categorie-produit/", "/type-materiel/", "/product-category/"];

/**
 * Destination finale d'une ancienne URL à slash final (« /produit/x/ »), calculée
 * en une fois pour éviter les chaînes de redirections.
 */
export async function resolveTrailingSlashTarget(cleanPath: string): Promise<string> {
  const prefix = LEGACY_CATEGORY_PREFIXES.find((p) => `${cleanPath}/`.startsWith(p));
  if (prefix) return resolveLegacyCategoryPath(cleanPath.slice(prefix.length).split("/"));
  const product = /^\/produit\/([^/]+)$/.exec(cleanPath);
  if (product?.[1]) {
    const slug = decodeURIComponent(product[1]);
    const exists = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (!exists) {
      const legacy = await prisma.product.findFirst({ where: { legacySlug: slug, status: "PUBLISHED" }, select: { slug: true } });
      if (legacy) return `/produit/${legacy.slug}`;
    }
  }
  return cleanPath;
}
