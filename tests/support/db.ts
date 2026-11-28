import { prisma } from "@/lib/db/prisma";

/** Vide toutes les tables (ordre indifférent grâce à CASCADE). */
export async function resetDatabase(): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (!tables.length) return;
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
}

export async function seedCategory(name: string, slug: string, extra: { parentId?: string; isVisible?: boolean } = {}) {
  return prisma.category.create({ data: { name, slug, parentId: extra.parentId ?? null, isVisible: extra.isVisible ?? true } });
}

export async function seedProduct(data: { name: string; slug: string; price?: string | null; sale?: string | null; status?: "DRAFT" | "PUBLISHED" | "ARCHIVED"; categoryId?: string | null; isAvailable?: boolean; stockQuantity?: number | null; reference?: string; priceUnit?: "PER_DAY" | "PER_WEEKEND" | "PER_EVENT" | "PER_WEEK" | "FLAT" }) {
  const price = data.price ?? null;
  const sale = data.sale ?? null;
  return prisma.product.create({
    data: {
      name: data.name,
      slug: data.slug,
      reference: data.reference ?? null,
      priceAmount: price,
      salePriceAmount: sale,
      effectivePrice: sale ?? price,
      priceUnit: data.priceUnit ?? "FLAT",
      status: data.status ?? "PUBLISHED",
      categoryId: data.categoryId ?? null,
      isAvailable: data.isAvailable ?? true,
      stockQuantity: data.stockQuantity ?? null,
      searchText: data.name.toLowerCase(),
      publishedAt: new Date(),
    },
  });
}

export async function seedUser(role: "ADMIN" | "EDITOR", email = `${role.toLowerCase()}@test.local`) {
  return prisma.user.create({ data: { email, name: role === "ADMIN" ? "Admin Test" : "Éditeur Test", role, passwordHash: "x" } });
}
