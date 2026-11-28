import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { CategoryError, createCategory, deleteCategory, getPublicCategoryTree, updateCategory } from "@/lib/services/categories";
import { ProductError, createProduct, deleteProduct, duplicateProduct, getPublicProductBySlug, listPublicProducts, setProductsStatus, updateProduct } from "@/lib/services/products";
import { productSchema, categorySchema } from "@/lib/validation/admin";
import { resetDatabase, seedProduct } from "../support/db";

const productInput = (over: Record<string, unknown> = {}) =>
  productSchema.parse({ name: "Lyre Beam 7R", priceAmount: "50", salePriceAmount: "", depositAmount: "", priceUnit: "PER_WEEKEND", status: "PUBLISHED", isAvailable: "on", tags: "lyre, beam", ...over });
const categoryInput = (over: Record<string, unknown> = {}) => categorySchema.parse({ name: "Éclairage", isVisible: "on", ...over });

describe("gestion des catégories", () => {
  beforeEach(resetDatabase);

  it("crée des catégories avec slug unique et sous-catégories", async () => {
    const a = await createCategory(categoryInput());
    const b = await createCategory(categoryInput());
    expect(a.slug).toBe("eclairage");
    expect(b.slug).toBe("eclairage-2");
    const child = await createCategory(categoryInput({ name: "Lyres", parentId: a.id }));
    expect(child.parentId).toBe(a.id);
  });

  it("empêche les boucles parent/enfant et les slugs en double", async () => {
    const a = await createCategory(categoryInput());
    const child = await createCategory(categoryInput({ name: "Lyres", parentId: a.id }));
    await expect(updateCategory(a.id, categoryInput({ parentId: child.id }))).rejects.toBeInstanceOf(CategoryError);
    await expect(updateCategory(child.id, categoryInput({ name: "Lyres", slug: "eclairage" }))).rejects.toThrow(/déjà utilisé/);
  });

  it("crée une redirection 301 quand le slug change", async () => {
    const a = await createCategory(categoryInput());
    await updateCategory(a.id, categoryInput({ slug: "lumiere" }));
    expect(await prisma.redirect.findUnique({ where: { fromPath: "/catalogue/eclairage" } })).toMatchObject({ toPath: "/catalogue/lumiere", statusCode: 301 });
  });

  it("supprime en détachant les produits et en remontant les sous-catégories", async () => {
    const a = await createCategory(categoryInput());
    const child = await createCategory(categoryInput({ name: "Lyres", parentId: a.id }));
    const p = await createProduct(productInput({ categoryId: a.id }));
    expect(await deleteCategory(a.id)).toEqual({ detachedProducts: 1 });
    expect((await prisma.category.findUniqueOrThrow({ where: { id: child.id } })).parentId).toBeNull();
    expect((await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).categoryId).toBeNull();
  });

  it("n'expose que les catégories visibles avec leurs produits publiés", async () => {
    const a = await createCategory(categoryInput());
    await createCategory(categoryInput({ name: "Secret", isVisible: "" }));
    await createProduct(productInput({ categoryId: a.id }));
    await createProduct(productInput({ name: "Brouillon", categoryId: a.id, status: "DRAFT" }));
    const tree = await getPublicCategoryTree();
    expect(tree.map((c) => [c.name, c.productCount])).toEqual([["Éclairage", 1]]);
  });
});

describe("gestion des produits", () => {
  beforeEach(resetDatabase);

  it("crée un produit avec slug, prix décimal, texte de recherche et relations", async () => {
    const other = await seedProduct({ name: "Pied de lyre", slug: "pied" });
    const p = await createProduct(productInput({ description: '<p onclick="x()">Belle <script>alert(1)</script>lyre</p>', relatedIds: [other.id] }));
    const saved = await prisma.product.findUniqueOrThrow({ where: { id: p.id }, include: { related: true } });
    expect(saved.slug).toBe("lyre-beam-7r");
    expect(saved.priceAmount?.toString()).toBe("50");
    expect(saved.effectivePrice?.toString()).toBe("50");
    expect(saved.description).toBe("<p>Belle lyre</p>");
    expect(saved.searchText).toContain("lyre beam 7r");
    expect(saved.tags).toEqual(["lyre", "beam"]);
    expect(saved.related.map((r) => r.targetId)).toEqual([other.id]);
    expect(saved.publishedAt).not.toBeNull();
  });

  it("refuse une référence déjà utilisée", async () => {
    await createProduct(productInput({ reference: "REF-1" }));
    await expect(createProduct(productInput({ name: "Autre", reference: "REF-1" }))).rejects.toBeInstanceOf(ProductError);
  });

  it("met à jour, gère la promo et redirige l'ancien slug", async () => {
    const p = await createProduct(productInput());
    await updateProduct(p.id, productInput({ slug: "lyre-beam", priceAmount: "60", salePriceAmount: "45" }));
    const saved = await prisma.product.findUniqueOrThrow({ where: { id: p.id } });
    expect(saved.effectivePrice?.toString()).toBe("45");
    expect(await prisma.redirect.findUnique({ where: { fromPath: "/produit/lyre-beam-7r" } })).toMatchObject({ toPath: "/produit/lyre-beam" });
  });

  it("publie, dépublie, duplique en brouillon et supprime", async () => {
    const p = await createProduct(productInput({ status: "DRAFT" }));
    expect(await getPublicProductBySlug(p.slug)).toBeNull();
    await setProductsStatus([p.id], "PUBLISHED");
    expect((await getPublicProductBySlug(p.slug))?.priceCents).toBe(5000);
    const copy = await duplicateProduct(p.id);
    expect(copy).toMatchObject({ status: "DRAFT", name: "Lyre Beam 7R (copie)" });
    await deleteProduct(p.id);
    expect(await prisma.product.count()).toBe(1);
  });

  it("recherche sans accents, filtre par prix et trie", async () => {
    await createProduct(productInput({ name: "Projecteur Éclairage LED", priceAmount: "15" }));
    await createProduct(productInput({ name: "Enceinte amplifiée", priceAmount: "45" }));
    await createProduct(productInput({ name: "Structure alu", priceAmount: "" }));
    expect((await listPublicProducts({ q: "eclairage" })).items.map((i) => i.name)).toEqual(["Projecteur Éclairage LED"]);
    expect((await listPublicProducts({ minPrice: 20 })).items.map((i) => i.name)).toEqual(["Enceinte amplifiée"]);
    expect((await listPublicProducts({ sort: "prix-asc" })).items.map((i) => i.name)).toEqual(["Projecteur Éclairage LED", "Enceinte amplifiée", "Structure alu"]);
    const paged = await listPublicProducts({ sort: "nom-asc", pageSize: 2, page: 2 });
    expect(paged).toMatchObject({ total: 3, pageCount: 2, page: 2 });
  });
});
