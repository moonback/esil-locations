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
