import "server-only";
import { prisma } from "@/lib/db/prisma";
import { type Prisma, type ProductStatus } from "@/generated/prisma/client";
import { type ProductCardView, type ProductImageView } from "@/types/catalog";
import { CATALOG_PAGE_SIZE } from "@/config/business";
import { sanitizeRichText, stripTags } from "@/lib/security/sanitize";
import { centsToDecimalString, toCents } from "@/lib/utils/money";
import { htmlToPlainText, normalizeSearch, truncate } from "@/lib/utils/text";
import { type ProductFormValues } from "@/lib/validation/admin";
import { getCategoryWithDescendants, upsertAutoRedirect } from "./categories";
import { effectivePriceCents } from "./estimate";
import { uniqueSlug } from "./slug";

export type { ProductCardView, ProductImageView };

// -----------------------------------------------------------------------------
// Types publics (sérialisables : utilisables dans les Client Components)
// -----------------------------------------------------------------------------

export { CATALOG_SORTS, isCatalogSort, type CatalogSort } from "@/config/catalog";
import { type CatalogSort } from "@/config/catalog";

/** Condition de visibilité publique d'un produit. */
export const PUBLIC_PRODUCT_WHERE = {
  status: "PUBLISHED",
  OR: [{ categoryId: null }, { category: { isVisible: true } }],
} satisfies Prisma.ProductWhereInput;

const cardSelect = {
  id: true,
  name: true,
  slug: true,
  shortDescription: true,
  description: true,
  priceAmount: true,
  salePriceAmount: true,
  priceUnit: true,
  priceNote: true,
  isAvailable: true,
  stockQuantity: true,
  category: { select: { name: true, slug: true, isVisible: true } },
  images: {
    where: { status: "READY" },
    orderBy: { position: "asc" },
    take: 1,
    select: { id: true, url: true, alt: true, width: true, height: true },
  },
} satisfies Prisma.ProductSelect;

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

function toImageView(img: { id: string; url: string | null; alt: string; width: number | null; height: number | null }, fallbackAlt: string): ProductImageView | null {
  if (!img.url) return null;
  return { id: img.id, url: img.url, alt: img.alt || fallbackAlt, width: img.width, height: img.height };
}

export function toCardView(row: CardRow): ProductCardView {
  const excerptSource = row.shortDescription || row.description || "";
  const firstImage = row.images[0];
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    excerpt: truncate(htmlToPlainText(excerptSource), 140),
    priceCents: effectivePriceCents(row.priceAmount, row.salePriceAmount),
    regularPriceCents: toCents(row.priceAmount),
    priceUnit: row.priceUnit,
    priceNote: row.priceNote,
    isAvailable: row.isAvailable,
    stockQuantity: row.stockQuantity,
    image: firstImage ? toImageView(firstImage, row.name) : null,
    category: row.category?.isVisible ? { name: row.category.name, slug: row.category.slug } : null,
  };
}

// -----------------------------------------------------------------------------
// Catalogue public
// -----------------------------------------------------------------------------

export type CatalogQuery = {
  q?: string;
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: CatalogSort;
  page?: number;
  pageSize?: number;
  onlyAvailable?: boolean;
};

export type CatalogResult = { items: ProductCardView[]; total: number; page: number; pageCount: number; pageSize: number };

export function buildSearchWhere(q: string | undefined): Prisma.ProductWhereInput[] {
  const terms = normalizeSearch(q ?? "").split(" ").filter((t) => t.length > 0).slice(0, 8);
  return terms.map((term) => ({ searchText: { contains: term } }));
}

function orderFor(sort: CatalogSort): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "nom-asc":
      return [{ name: "asc" }];
    case "nom-desc":
      return [{ name: "desc" }];
    case "prix-asc":
      return [{ effectivePrice: { sort: "asc", nulls: "last" } }, { name: "asc" }];
    case "prix-desc":
      return [{ effectivePrice: { sort: "desc", nulls: "last" } }, { name: "asc" }];
    case "nouveautes":
      return [{ publishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }];
    case "popularite":
    default:
      return [{ isFeatured: "desc" }, { quoteCount: "desc" }, { name: "asc" }];
  }
}

export async function listPublicProducts(query: CatalogQuery): Promise<CatalogResult> {
  const pageSize = query.pageSize ?? CATALOG_PAGE_SIZE;
  const and: Prisma.ProductWhereInput[] = [PUBLIC_PRODUCT_WHERE, ...buildSearchWhere(query.q)];
  if (query.categoryId) {
    and.push({ categoryId: { in: await getCategoryWithDescendants(query.categoryId) } });
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    and.push({
      effectivePrice: {
        ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
      },
    });
  }
  if (query.onlyAvailable) and.push({ isAvailable: true });
  const where: Prisma.ProductWhereInput = { AND: and };
  const total = await prisma.product.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, query.page ?? 1), pageCount);
  const rows = await prisma.product.findMany({
    where,
    orderBy: orderFor(query.sort ?? "popularite"),
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: cardSelect,
  });
  return { items: rows.map(toCardView), total, page, pageCount, pageSize };
}

/** Bornes de prix du catalogue public (pour le filtre). */
export async function getPublicPriceRange(): Promise<{ min: number; max: number } | null> {
  const agg = await prisma.product.aggregate({
    where: { ...PUBLIC_PRODUCT_WHERE, effectivePrice: { not: null } },
    _min: { effectivePrice: true },
    _max: { effectivePrice: true },
  });
  const min = toCents(agg._min.effectivePrice);
  const max = toCents(agg._max.effectivePrice);
  if (min === null || max === null) return null;
  return { min: Math.floor(min / 100), max: Math.ceil(max / 100) };
}

export async function getFeaturedProducts(limit = 8): Promise<ProductCardView[]> {
  const rows = await prisma.product.findMany({
    where: PUBLIC_PRODUCT_WHERE,
    orderBy: [{ isFeatured: "desc" }, { quoteCount: "desc" }, { publishedAt: { sort: "desc", nulls: "last" } }],
    take: limit,
    select: cardSelect,
  });
  return rows.map(toCardView);
}

export async function getPublicProductBySlug(slug: string) {
  const product = await prisma.product.findFirst({
    where: { ...PUBLIC_PRODUCT_WHERE, slug },
    include: {
      category: { select: { id: true, name: true, slug: true, isVisible: true } },
      images: { where: { status: "READY" }, orderBy: { position: "asc" } },
      related: {
        orderBy: { position: "asc" },
        include: { target: { select: { ...cardSelect, status: true } } },
      },
    },
  });
  if (!product) return null;
  const related = product.related
    .map((r) => r.target)
    .filter((t) => t.status === "PUBLISHED" && (!t.category || t.category.isVisible))
    .map(toCardView);
  // Complète avec des produits de la même catégorie si peu de produits associés.
  if (related.length < 4 && product.categoryId) {
    const more = await prisma.product.findMany({
      where: { ...PUBLIC_PRODUCT_WHERE, categoryId: product.categoryId, id: { notIn: [product.id, ...related.map((r) => r.id)] } },
      orderBy: [{ quoteCount: "desc" }, { name: "asc" }],
      take: 4 - related.length,
      select: cardSelect,
    });
    related.push(...more.map(toCardView));
  }
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    reference: product.reference,
    shortDescription: product.shortDescription ? sanitizeRichText(product.shortDescription) : "",
    description: product.description ? sanitizeRichText(product.description) : "",
    additionalInfo: product.additionalInfo ? sanitizeRichText(product.additionalInfo) : "",
    priceCents: effectivePriceCents(product.priceAmount, product.salePriceAmount),
    regularPriceCents: toCents(product.priceAmount),
    depositCents: toCents(product.depositAmount),
    priceUnit: product.priceUnit,
    priceNote: product.priceNote,
    isAvailable: product.isAvailable,
    stockQuantity: product.stockQuantity,
    metaTitle: product.metaTitle,
    metaDescription: product.metaDescription,
    updatedAt: product.updatedAt,
    category: product.category?.isVisible ? product.category : null,
    images: product.images.map((img) => toImageView(img, product.name)).filter((i): i is ProductImageView => i !== null),
    related,
  };
}
export type PublicProduct = NonNullable<Awaited<ReturnType<typeof getPublicProductBySlug>>>;

/** Recherche d'un produit par ancien slug WooCommerce (redirection 301). */
export async function findSlugByLegacySlug(legacySlug: string): Promise<string | null> {
  const p = await prisma.product.findFirst({ where: { legacySlug, status: "PUBLISHED" }, select: { slug: true } });
  return p?.slug ?? null;
}

// -----------------------------------------------------------------------------
// Administration
// -----------------------------------------------------------------------------

export class ProductError extends Error {}

export function computeSearchText(parts: {
  name: string;
  reference?: string | null;
  shortDescription?: string | null;
  tags?: string[];
  categoryName?: string | null;
}): string {
  return normalizeSearch(
    [parts.name, parts.reference ?? "", htmlToPlainText(parts.shortDescription ?? ""), (parts.tags ?? []).join(" "), parts.categoryName ?? ""].join(" "),
  ).slice(0, 4000);
}

export function computeEffectivePrice(price: string | null, sale: string | null): string | null {
  const cents = effectivePriceCents(price, sale);
  return cents === null ? null : centsToDecimalString(cents);
}

async function productData(values: ProductFormValues) {
  const category = values.categoryId
    ? await prisma.category.findUnique({ where: { id: values.categoryId }, select: { id: true, name: true } })
    : null;
  if (values.categoryId && !category) throw new ProductError("Catégorie introuvable.");
  return {
    name: stripTags(values.name),
    reference: values.reference ?? null,
    shortDescription: values.shortDescription ? sanitizeRichText(values.shortDescription) : null,
    description: values.description ? sanitizeRichText(values.description) : null,
    additionalInfo: values.additionalInfo ? sanitizeRichText(values.additionalInfo) : null,
    priceAmount: values.priceAmount,
    salePriceAmount: values.salePriceAmount,
    effectivePrice: computeEffectivePrice(values.priceAmount, values.salePriceAmount),
    priceUnit: values.priceUnit,
    priceNote: values.priceNote ?? null,
    depositAmount: values.depositAmount,
    status: values.status,
    isAvailable: values.isAvailable,
    isFeatured: values.isFeatured,
    stockQuantity: values.stockQuantity,
    categoryId: category?.id ?? null,
    metaTitle: values.metaTitle ?? null,
    metaDescription: values.metaDescription ?? null,
    tags: values.tags,
    searchText: computeSearchText({ ...values, categoryName: category?.name ?? null }),
  };
}

async function assertReferenceFree(reference: string | null | undefined, exceptId?: string) {
  if (!reference) return;
  const existing = await prisma.product.findUnique({ where: { reference }, select: { id: true } });
  if (existing && existing.id !== exceptId) throw new ProductError(`La référence « ${reference} » est déjà utilisée.`);
}

async function slugTaken(slug: string, exceptId?: string): Promise<boolean> {
  const existing = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
  return Boolean(existing && existing.id !== exceptId);
}

async function setRelations(tx: Prisma.TransactionClient, productId: string, relatedIds: string[]) {
  const ids = [...new Set(relatedIds)].filter((id) => id !== productId);
  const existing = await tx.product.findMany({ where: { id: { in: ids } }, select: { id: true } });
  const valid = new Set(existing.map((p) => p.id));
  await tx.productRelation.deleteMany({ where: { sourceId: productId } });
  const rows = ids.filter((id) => valid.has(id)).map((targetId, position) => ({ sourceId: productId, targetId, position }));
  if (rows.length) await tx.productRelation.createMany({ data: rows });
}

export async function createProduct(values: ProductFormValues) {
  await assertReferenceFree(values.reference);
  if (values.slug && (await slugTaken(values.slug))) throw new ProductError(`Le slug « ${values.slug} » est déjà utilisé.`);
  const slug = values.slug ?? (await uniqueSlug(values.name, (s) => slugTaken(s)));
  const data = await productData(values);
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: { ...data, slug, publishedAt: values.status === "PUBLISHED" ? new Date() : null },
    });
    await setRelations(tx, product.id, values.relatedIds);
    return product;
  });
}

export async function updateProduct(id: string, values: ProductFormValues) {
  const current = await prisma.product.findUnique({ where: { id } });
  if (!current) throw new ProductError("Produit introuvable.");
  await assertReferenceFree(values.reference, id);
  const slug = values.slug ?? current.slug;
  if (slug !== current.slug && (await slugTaken(slug, id))) throw new ProductError(`Le slug « ${slug} » est déjà utilisé.`);
  const data = await productData(values);
  const updated = await prisma.$transaction(async (tx) => {
    const product = await tx.product.update({
      where: { id },
      data: {
        ...data,
        slug,
        publishedAt: values.status === "PUBLISHED" ? (current.publishedAt ?? new Date()) : current.publishedAt,
      },
    });
    await setRelations(tx, id, values.relatedIds);
    return product;
  });
  if (slug !== current.slug) await upsertAutoRedirect(`/produit/${current.slug}`, `/produit/${slug}`);
  return updated;
}

export async function setProductsStatus(ids: string[], status: ProductStatus) {
  const now = new Date();
  if (status === "PUBLISHED") {
    await prisma.product.updateMany({ where: { id: { in: ids }, publishedAt: null }, data: { publishedAt: now } });
  }
  return prisma.product.updateMany({ where: { id: { in: ids } }, data: { status } });
}

export async function deleteProduct(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, include: { images: true } });
  if (!product) throw new ProductError("Produit introuvable.");
  // Les lignes de devis conservent leur instantané (productId passe à null).
  await prisma.product.delete({ where: { id } });
  return product;
}

export async function duplicateProduct(id: string) {
  const source = await prisma.product.findUnique({ where: { id }, include: { related: true } });
  if (!source) throw new ProductError("Produit introuvable.");
  const name = `${source.name} (copie)`;
  const slug = await uniqueSlug(name, (s) => slugTaken(s));
  return prisma.product.create({
    data: {
      name,
      slug,
      shortDescription: source.shortDescription,
      description: source.description,
      additionalInfo: source.additionalInfo,
      priceAmount: source.priceAmount,
      salePriceAmount: source.salePriceAmount,
      effectivePrice: source.effectivePrice,
      priceUnit: source.priceUnit,
      priceNote: source.priceNote,
      depositAmount: source.depositAmount,
      status: "DRAFT",
      isAvailable: source.isAvailable,
      stockQuantity: source.stockQuantity,
      categoryId: source.categoryId,
      tags: source.tags,
      searchText: source.searchText,
      related: { create: source.related.map((r) => ({ targetId: r.targetId, position: r.position })) },
    },
  });
}

export type AdminProductFilters = { q?: string; status?: ProductStatus; categoryId?: string; page?: number; issues?: "noprice" | "noimage" | "pendingimages" };

export async function listAdminProducts(filters: AdminProductFilters, pageSize = 30) {
  const and: Prisma.ProductWhereInput[] = buildSearchWhere(filters.q);
  if (filters.status) and.push({ status: filters.status });
  if (filters.categoryId) and.push({ categoryId: filters.categoryId === "none" ? null : filters.categoryId });
  if (filters.issues === "noprice") and.push({ priceAmount: null });
  if (filters.issues === "noimage") and.push({ images: { none: { status: "READY" } } });
  if (filters.issues === "pendingimages") and.push({ images: { some: { status: { in: ["PENDING", "FAILED"] } } } });
  const where: Prisma.ProductWhereInput = { AND: and };
  const total = await prisma.product.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, filters.page ?? 1), pageCount);
  const items = await prisma.product.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      name: true,
      slug: true,
      reference: true,
      status: true,
      isAvailable: true,
      isFeatured: true,
      priceAmount: true,
      salePriceAmount: true,
      priceUnit: true,
      legacyId: true,
      legacyStatus: true,
      updatedAt: true,
      category: { select: { name: true } },
      images: { where: { status: "READY" }, orderBy: { position: "asc" }, take: 1, select: { url: true } },
      _count: { select: { images: { where: { status: { in: ["PENDING", "FAILED"] } } } } },
    },
  });
  return { items, total, page, pageCount };
}

export async function getAdminProduct(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: { position: "asc" } },
      related: { orderBy: { position: "asc" }, include: { target: { select: { id: true, name: true, status: true } } } },
      category: { select: { id: true, name: true } },
    },
  });
}

/** Liste légère pour le sélecteur de produits associés. */
export async function listProductOptions() {
  return prisma.product.findMany({
    where: { status: { not: "ARCHIVED" } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, status: true },
  });
}

/** Ordonne les images d'un produit selon la liste fournie. */
export async function reorderProductImages(productId: string, orderedIds: string[]) {
  const images = await prisma.productImage.findMany({ where: { productId }, select: { id: true } });
  const owned = new Set(images.map((i) => i.id));
  const ids = orderedIds.filter((id) => owned.has(id));
  await prisma.$transaction(ids.map((id, position) => prisma.productImage.update({ where: { id }, data: { position } })));
}
