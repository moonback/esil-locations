import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/config/site";
import { prisma } from "@/lib/db/prisma";
import { PUBLIC_PRODUCT_WHERE } from "@/lib/services/products";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, pages] = await Promise.all([
    prisma.product.findMany({
      where: PUBLIC_PRODUCT_WHERE,
      select: { slug: true, updatedAt: true, images: { where: { status: "READY" }, orderBy: { position: "asc" }, take: 5, select: { url: true } } },
    }),
    prisma.category.findMany({ where: { isVisible: true, products: { some: { status: "PUBLISHED" } } }, select: { slug: true, updatedAt: true } }),
    prisma.page.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } }),
  ]);
  const now = new Date();
  return [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/catalogue"), lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/devis"), changeFrequency: "yearly", priority: 0.6 },
    { url: absoluteUrl("/contact"), changeFrequency: "yearly", priority: 0.5 },
    { url: absoluteUrl("/a-propos"), changeFrequency: "yearly", priority: 0.5 },
    ...categories.map((c) => ({ url: absoluteUrl(`/catalogue/${c.slug}`), lastModified: c.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...products.map((p) => ({
      url: absoluteUrl(`/produit/${p.slug}`),
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
      images: p.images.map((i) => absoluteUrl(i.url as string)),
    })),
    ...pages.map((p) => ({ url: absoluteUrl(`/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
