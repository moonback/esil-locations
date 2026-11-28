/** Données de test E2E (exécuté par tsx depuis global-setup.ts). */
import { execSync } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../../src/generated/prisma/client";
import { E2E_ADMIN, E2E_EDITOR } from "./fixtures";

const E2E_DATABASE_URL = process.env.DATABASE_URL as string;
if (!E2E_DATABASE_URL?.includes("e2e")) throw new Error("Base E2E attendue.");

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: E2E_DATABASE_URL }) });
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  execSync("npx tsx prisma/seed.ts", { env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL, SEED_ADMIN_EMAIL: E2E_ADMIN.email, SEED_ADMIN_PASSWORD: E2E_ADMIN.password, SEED_ADMIN_NAME: "Admin E2E" }, stdio: "pipe" });
  await prisma.user.create({ data: { email: E2E_EDITOR.email, name: "Éditeur E2E", role: "EDITOR", passwordHash: await bcrypt.hash(E2E_EDITOR.password, 10) } });

  const son = await prisma.category.findUniqueOrThrow({ where: { slug: "sonorisation" } });
  const lumiere = await prisma.category.findUniqueOrThrow({ where: { slug: "eclairage" } });
  const micros = await prisma.category.create({ data: { name: "Micros", slug: "micros", parentId: son.id, legacySlug: "micro-hf" } });
  const products = [
    { name: "Enceinte amplifiée E2E", slug: "enceinte-amplifiee-e2e", price: "45.00", categoryId: son.id, legacySlug: "location-enceinte-amplifiee" },
    { name: "Micro HF E2E", slug: "micro-hf-e2e", price: "15.00", categoryId: micros.id },
    { name: "Lyre Beam E2E", slug: "lyre-beam-e2e", price: "40.00", sale: "30.00", categoryId: lumiere.id },
    { name: "Structure sur devis E2E", slug: "structure-e2e", price: null, categoryId: lumiere.id },
    { name: "Produit brouillon E2E", slug: "brouillon-e2e", price: "10.00", categoryId: son.id, status: "DRAFT" as const },
  ];
  for (const p of products) {
    await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        priceAmount: p.price,
        salePriceAmount: p.sale ?? null,
        effectivePrice: p.sale ?? p.price,
        categoryId: p.categoryId,
        status: p.status ?? "PUBLISHED",
        publishedAt: new Date(),
        legacySlug: p.legacySlug ?? null,
        shortDescription: `<p>Description de test pour ${p.name}.</p>`,
        searchText: p.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""),
      },
    });
  }
  const lyre = await prisma.product.findUniqueOrThrow({ where: { slug: "lyre-beam-e2e" } });
  const year = new Date().getFullYear() + 1;
  await prisma.quote.create({
    data: {
      reference: "ESIL-0000-E2ETST",
      firstName: "Dominique",
      lastName: "Initial",
      email: "dominique@example.com",
      phone: "0600000000",
      eventType: "Mariage",
      eventStartDate: new Date(`${year}-05-01T00:00:00Z`),
      eventEndDate: new Date(`${year}-05-02T00:00:00Z`),
      deliveryAddress: "2 rue du Test",
      city: "Limay",
      postalCode: "78520",
      estimatedTotal: "30.00",
      consentAt: new Date(),
      items: { create: { productId: lyre.id, productName: lyre.name, quantity: 1, unitPrice: "30.00", lineTotal: "30.00", priceUnit: "FLAT" } },
      statusHistory: { create: { toStatus: "NEW", comment: "Jeu de données E2E" } },
    },
  });
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
