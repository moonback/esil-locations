import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import {
  CUSTOMER_SESSION_TTL_MS,
  LOGIN_TOKEN_TTL_MS,
  consumeLoginToken,
  createCustomerSession,
  createLoginToken,
  getCustomerBySession,
  hashToken,
  listCustomerQuotes,
  revokeCustomerSession,
} from "@/lib/services/customers";
import { createQuoteRequest } from "@/lib/services/quotes";
import { buildQuoteRequestSchema } from "@/lib/validation/quote";
import { resetDatabase, seedProduct } from "../support/db";

async function quoteFor(email: string, productId: string) {
  const input = buildQuoteRequestSchema("2026-11-28").parse({
    firstName: "Camille",
    lastName: "Martin",
    email,
    phone: "0612345678",
    eventType: "Mariage",
    eventStartDate: "2027-06-12",
    eventEndDate: "2027-06-13",
    deliveryAddress: "12 rue des Fêtes",
    city: "Limay",
    postalCode: "78520",
    items: [{ productId, quantity: 1 }],
    consent: true,
  });
  return createQuoteRequest(input, { ipHash: null, userAgent: null });
}

describe("connexion client par lien magique", () => {
  beforeEach(resetDatabase);

  it("ne stocke que l'empreinte du jeton et crée le client à la première connexion", async () => {
    const raw = await createLoginToken("camille@example.com");
    expect(await prisma.customerLoginToken.findUnique({ where: { tokenHash: raw } })).toBeNull();
    expect(await prisma.customerLoginToken.findUnique({ where: { tokenHash: hashToken(raw) } })).not.toBeNull();
    const customer = await consumeLoginToken(raw);
    expect(customer?.email).toBe("camille@example.com");
    expect(await prisma.customer.count()).toBe(1);
  });

  it("refuse un jeton réutilisé, même en parallèle", async () => {
    const raw = await createLoginToken("camille@example.com");
    const results = await Promise.all([consumeLoginToken(raw), consumeLoginToken(raw)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await consumeLoginToken(raw)).toBeNull();
  });

  it("refuse un jeton expiré ou inconnu", async () => {
    const issued = new Date("2026-11-28T10:00:00Z");
    const raw = await createLoginToken("camille@example.com", issued);
    expect(await consumeLoginToken(raw, new Date(issued.getTime() + LOGIN_TOKEN_TTL_MS + 1))).toBeNull();
    expect(await consumeLoginToken("inconnu")).toBeNull();
    expect(await consumeLoginToken("")).toBeNull();
  });

  it("gère des sessions révocables et expirantes", async () => {
    const customer = await prisma.customer.create({ data: { email: "camille@example.com" } });
    const now = new Date();
    const session = await createCustomerSession(customer.id, now);
    expect((await getCustomerBySession(session.raw))?.id).toBe(customer.id);
    expect(await getCustomerBySession(session.raw, new Date(now.getTime() + CUSTOMER_SESSION_TTL_MS + 1))).toBeNull();
    await revokeCustomerSession(session.raw);
    expect(await getCustomerBySession(session.raw)).toBeNull();
    expect(await getCustomerBySession(undefined)).toBeNull();
  });

  it("un client ne voit jamais les devis d'un autre", async () => {
    const p = await seedProduct({ name: "Enceinte", slug: "enceinte", price: "50" });
    const a = await quoteFor("Alice@Example.com", p.id);
    const b = await quoteFor("bob@example.com", p.id);
    const aliceQuotes = await listCustomerQuotes("alice@example.com");
    expect(aliceQuotes.map((q) => q.id)).toEqual([a.id]);
    expect((await listCustomerQuotes("bob@example.com")).map((q) => q.id)).toEqual([b.id]);
    expect(await listCustomerQuotes("eve@example.com")).toEqual([]);
  });
});
