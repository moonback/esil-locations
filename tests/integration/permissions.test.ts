import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { resetDatabase, seedProduct, seedUser } from "../support/db";

const session = vi.hoisted(() => ({ current: null as null | { user: { id: string; role: "ADMIN" | "EDITOR" } } }));
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn(async () => session.current), signIn: vi.fn(), signOut: vi.fn() }));

const { deleteProductAction, saveProductAction } = await import("@/lib/actions/admin/products");
const { createUserAction } = await import("@/lib/actions/admin/site");
const { deleteQuoteAction } = await import("@/lib/actions/admin/quotes");

const empty = { ok: false, message: null };

function productForm(name: string) {
  const fd = new FormData();
  fd.set("name", name);
  fd.set("priceUnit", "FLAT");
  fd.set("status", "DRAFT");
  return fd;
}

describe("contrôle des permissions côté serveur", () => {
  beforeEach(async () => {
    await resetDatabase();
    session.current = null;
  });

  it("refuse toute action sans session", async () => {
    const res = await saveProductAction(null, empty, productForm("X"));
    expect(res).toMatchObject({ ok: false, message: expect.stringMatching(/Session expirée/) });
    expect(await prisma.product.count()).toBe(0);
  });

  it("autorise l'éditeur à créer un produit mais pas à le supprimer", async () => {
    const editor = await seedUser("EDITOR");
    session.current = { user: { id: editor.id, role: "EDITOR" } };
    expect((await saveProductAction(null, empty, productForm("Lyre"))).ok).toBe(true);
    const p = await prisma.product.findFirstOrThrow();
    const del = await deleteProductAction(p.id, empty, new FormData());
    expect(del).toMatchObject({ ok: false, message: expect.stringMatching(/droits/) });
    expect(await prisma.product.count()).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: "product.create", userId: editor.id } })).toBe(1);
  });

  it("interdit à l'éditeur la gestion des comptes et la suppression de devis", async () => {
    const editor = await seedUser("EDITOR");
    session.current = { user: { id: editor.id, role: "EDITOR" } };
    const fd = new FormData();
    fd.set("name", "Pirate");
    fd.set("email", "pirate@x.fr");
    fd.set("role", "ADMIN");
    fd.set("password", "MotDePasse2026");
    expect((await createUserAction(empty, fd)).ok).toBe(false);
    expect(await prisma.user.count()).toBe(1);
    expect((await deleteQuoteAction("abc", empty, new FormData())).ok).toBe(false);
  });

  it("relit le rôle en base : un compte désactivé perd l'accès malgré sa session", async () => {
    const admin = await seedUser("ADMIN");
    session.current = { user: { id: admin.id, role: "ADMIN" } };
    await prisma.user.update({ where: { id: admin.id }, data: { isActive: false } });
    const p = await seedProduct({ name: "P", slug: "p" });
    expect((await deleteProductAction(p.id, empty, new FormData())).ok).toBe(false);
  });

  it("autorise l'administrateur", async () => {
    const admin = await seedUser("ADMIN");
    session.current = { user: { id: admin.id, role: "ADMIN" } };
    const p = await seedProduct({ name: "P", slug: "p" });
    expect(await deleteProductAction(p.id, empty, new FormData())).toMatchObject({ ok: true, redirectTo: "/admin/produits" });
  });

  it("valide les entrées et renvoie les erreurs par champ", async () => {
    const admin = await seedUser("ADMIN");
    session.current = { user: { id: admin.id, role: "ADMIN" } };
    const fd = productForm("");
    fd.set("priceAmount", "abc");
    const res = await saveProductAction(null, empty, fd);
    expect(res.ok).toBe(false);
    expect(Object.keys(res.fieldErrors ?? {})).toEqual(expect.arrayContaining(["name", "priceAmount"]));
  });
});
