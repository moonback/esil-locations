import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { createQuoteRequest, updateQuoteStatus } from "@/lib/services/quotes";
import { cancelReservation, createManualReservation } from "@/lib/services/availability";
import { buildQuoteRequestSchema } from "@/lib/validation/quote";
import { resetDatabase, seedCategory, seedProduct, seedUser } from "../support/db";

const today = "2026-11-28";
const meta = { ipHash: "hash", userAgent: "vitest" };

function request(items: { productId: string; quantity: number }[]) {
  return buildQuoteRequestSchema(today).parse({
    firstName: "Camille",
    lastName: "Martin",
    email: "camille@example.com",
    phone: "0612345678",
    eventType: "Mariage",
    eventStartDate: "2027-06-12",
    eventEndDate: "2027-06-13",
    deliveryAddress: "12 rue des Fêtes",
    city: "Limay",
    postalCode: "78520",
    comments: "<b>120</b> invités",
    items,
    consent: true,
  });
}

describe("création d'une demande de devis", () => {
  beforeEach(resetDatabase);

  it("enregistre la demande avec des montants recalculés côté serveur", async () => {
    const enceinte = await seedProduct({ name: "Enceinte", slug: "enceinte", price: "110.00", sale: "75.00" });
    const lyre = await seedProduct({ name: "Lyre", slug: "lyre", price: "40.00" });
    const surDevis = await seedProduct({ name: "Structure", slug: "structure", price: null });

    const created = await createQuoteRequest(request([
      { productId: enceinte.id, quantity: 2 },
      { productId: lyre.id, quantity: 3 },
      { productId: surDevis.id, quantity: 1 },
    ]), meta);

    expect(created.reference).toMatch(/^ESIL-\d{4}-[A-Z0-9]{6}$/);
    const quote = await prisma.quote.findUniqueOrThrow({ where: { id: created.id }, include: { items: true, statusHistory: true } });
    expect(quote.status).toBe("NEW");
    expect(quote.estimatedTotal.toString()).toBe("270");
    expect(quote.hasUnpricedItems).toBe(true);
    expect(quote.comments).toBe("120 invités");
    expect(quote.items.find((i) => i.productId === enceinte.id)).toMatchObject({ quantity: 2, productName: "Enceinte" });
    expect(quote.items.find((i) => i.productId === enceinte.id)?.unitPrice?.toString()).toBe("75");
    expect(quote.items.find((i) => i.productId === surDevis.id)?.unitPrice).toBeNull();
    expect(quote.statusHistory).toHaveLength(1);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: lyre.id } })).quoteCount).toBe(1);
  });

  it("applique la durée demandée au tarif journalier, côté serveur", async () => {
    const day = await seedProduct({ name: "Projecteur", slug: "projecteur", price: "30.00", priceUnit: "PER_DAY" });
    const flat = await seedProduct({ name: "Écran", slug: "ecran", price: "50.00" });
    // Du 12 au 13 juin = 2 jours : 30 × 2 × 3 + 50
    const created = await createQuoteRequest(request([{ productId: day.id, quantity: 3 }, { productId: flat.id, quantity: 1 }]), meta);
    const quote = await prisma.quote.findUniqueOrThrow({ where: { id: created.id }, include: { items: true } });
    expect(quote.estimatedTotal.toString()).toBe("230");
    expect(quote.items.find((i) => i.productId === day.id)).toMatchObject({ rentalUnits: 2 });
    expect(quote.items.find((i) => i.productId === day.id)?.lineTotal?.toString()).toBe("180");
    expect(quote.items.find((i) => i.productId === flat.id)).toMatchObject({ rentalUnits: 1 });
  });

  it("refuse un produit non publié, masqué ou indisponible", async () => {
    const draft = await seedProduct({ name: "Brouillon", slug: "brouillon", price: "10", status: "DRAFT" });
    await expect(createQuoteRequest(request([{ productId: draft.id, quantity: 1 }]), meta)).rejects.toThrow(/plus proposé/);

    const hidden = await seedCategory("Cachée", "cachee", { isVisible: false });
    const inHidden = await seedProduct({ name: "Caché", slug: "cache", price: "10", categoryId: hidden.id });
    await expect(createQuoteRequest(request([{ productId: inHidden.id, quantity: 1 }]), meta)).rejects.toThrow(/plus proposé/);

    const unavailable = await seedProduct({ name: "Indispo", slug: "indispo", price: "10", isAvailable: false });
    await expect(createQuoteRequest(request([{ productId: unavailable.id, quantity: 1 }]), meta)).rejects.toThrow(/indisponible/);
    expect(await prisma.quote.count()).toBe(0);
  });

  it("réserve le stock sur les dates : deux demandes simultanées sur le dernier exemplaire, une seule aboutit", async () => {
    const p = await seedProduct({ name: "Borne", slug: "borne", price: "140", stockQuantity: 1 });
    const results = await Promise.allSettled([
      createQuoteRequest(request([{ productId: p.id, quantity: 1 }]), meta),
      createQuoteRequest(request([{ productId: p.id, quantity: 1 }]), meta),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected");
    expect(rejected?.status === "rejected" && String(rejected.reason)).toMatch(/plus disponible sur ces dates/);
    expect(await prisma.reservation.count({ where: { productId: p.id, status: "PENDING", source: "QUOTE" } })).toBe(1);
  });

  it("une indisponibilité (maintenance) bloque sa période seulement", async () => {
    const p = await seedProduct({ name: "Lyre", slug: "lyre", price: "40", stockQuantity: 2 });
    await prisma.reservation.create({
      data: { productId: p.id, quantity: 2, startDate: new Date("2027-06-13T00:00:00Z"), endDate: new Date("2027-06-20T00:00:00Z"), status: "CONFIRMED", source: "MAINTENANCE" },
    });
    await expect(createQuoteRequest(request([{ productId: p.id, quantity: 1 }]), meta)).rejects.toThrow(/plus disponible/);
    await prisma.reservation.updateMany({ data: { startDate: new Date("2027-06-14T00:00:00Z") } });
    await expect(createQuoteRequest(request([{ productId: p.id, quantity: 2 }]), meta)).resolves.toMatchObject({ reference: expect.any(String) });
  });

  it("refuser libère le stock, accepter confirme, réactiver revérifie la disponibilité", async () => {
    const p = await seedProduct({ name: "Machine à fumée", slug: "fumee", price: "30", stockQuantity: 1 });
    const admin = await seedUser("ADMIN");
    const first = await createQuoteRequest(request([{ productId: p.id, quantity: 1 }]), meta);
    await updateQuoteStatus({ quoteId: first.id, status: "REJECTED", comment: null, notifyCustomer: false, userId: admin.id });
    expect((await prisma.reservation.findFirstOrThrow({ where: { quoteId: first.id } })).status).toBe("CANCELLED");

    const second = await createQuoteRequest(request([{ productId: p.id, quantity: 1 }]), meta);
    await updateQuoteStatus({ quoteId: second.id, status: "ACCEPTED", comment: null, notifyCustomer: false, userId: admin.id });
    expect((await prisma.reservation.findFirstOrThrow({ where: { quoteId: second.id } })).status).toBe("CONFIRMED");

    await expect(updateQuoteStatus({ quoteId: first.id, status: "IN_PROGRESS", comment: null, notifyCustomer: false, userId: admin.id })).rejects.toThrow(/réactiver/);
    expect((await prisma.quote.findUniqueOrThrow({ where: { id: first.id } })).status).toBe("REJECTED");
  });

  it("refuse une quantité supérieure au stock déclaré", async () => {
    const p = await seedProduct({ name: "Borne", slug: "borne", price: "140", stockQuantity: 2 });
    await expect(createQuoteRequest(request([{ productId: p.id, quantity: 3 }]), meta)).rejects.toThrow(/2 exemplaire/);
  });

  it("trace les changements de statut", async () => {
    const p = await seedProduct({ name: "Micro", slug: "micro", price: "10" });
    const admin = await seedUser("ADMIN");
    const q = await createQuoteRequest(request([{ productId: p.id, quantity: 1 }]), meta);
    const res = await updateQuoteStatus({ quoteId: q.id, status: "QUOTE_SENT", comment: "Devis envoyé par e-mail", notifyCustomer: true, userId: admin.id });
    expect(res).toEqual({ changed: true, notified: true });
    const history = await prisma.quoteStatusHistory.findMany({ where: { quoteId: q.id }, orderBy: { createdAt: "asc" } });
    expect(history.map((h) => [h.fromStatus, h.toStatus])).toEqual([[null, "NEW"], ["NEW", "QUOTE_SENT"]]);
    expect(history[1]).toMatchObject({ userId: admin.id, notified: true, comment: "Devis envoyé par e-mail" });
  });
});

describe("réservations saisies dans le back-office", () => {
  beforeEach(resetDatabase);
  const day = (v: string) => new Date(`${v}T00:00:00Z`);

  it("contrôle le stock pour une réservation manuelle, pas pour une maintenance, et n'annule pas celles d'un devis", async () => {
    const p = await seedProduct({ name: "Enceinte", slug: "enceinte", price: "50", stockQuantity: 2 });
    const admin = await seedUser("ADMIN");
    const base = { productId: p.id, startDate: day("2027-06-12"), endDate: day("2027-06-13"), note: null, userId: admin.id };
    await createManualReservation({ ...base, source: "MANUAL", quantity: 2 });
    await expect(createManualReservation({ ...base, source: "MANUAL", quantity: 1 })).rejects.toThrow(/plus disponible/);
    await expect(createManualReservation({ ...base, source: "MAINTENANCE", quantity: 1 })).resolves.toMatchObject({ status: "CONFIRMED" });

    const q = await createQuoteRequest(request([{ productId: p.id, quantity: 1 }]), meta).catch((e: unknown) => e);
    expect(String(q)).toMatch(/plus disponible/);

    const manual = await prisma.reservation.findFirstOrThrow({ where: { source: "MANUAL" } });
    await cancelReservation(manual.id);
    const quote = await createQuoteRequest(request([{ productId: p.id, quantity: 1 }]), meta);
    const fromQuote = await prisma.reservation.findFirstOrThrow({ where: { quoteId: quote.id } });
    await expect(cancelReservation(fromQuote.id)).rejects.toThrow(/devis/);
  });
});
