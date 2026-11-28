import "server-only";
import { randomInt } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { Prisma, type QuoteStatus } from "@/generated/prisma/client";
import { absoluteUrl, siteUrl } from "@/config/site";
import { type PriceUnitKey, type QuoteStatusKey } from "@/config/business";
import { sendEmail } from "@/lib/email/send";
import { newQuoteAdminEmail, quoteReceivedCustomerEmail, quoteStatusEmail, type EmailQuote } from "@/lib/email/templates";
import { centsToDecimalString, toCents } from "@/lib/utils/money";
import { formatDay, parseDay } from "@/lib/utils/dates";
import { stripTags } from "@/lib/security/sanitize";
import { type QuoteRequest } from "@/lib/validation/quote";
import { AvailabilityError, lockAndCheckAvailability } from "./availability";
import { computeEstimate, effectivePriceCents } from "./estimate";
import { PUBLIC_PRODUCT_WHERE } from "./products";
import { getNotificationRecipient, getSiteSettings } from "./settings";

// Alphabet sans caractères ambigus (0/O, 1/I/L)
const REF_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Référence lisible et unique : ESIL-2611-7KQ4XH (année+mois, 6 caractères aléatoires). */
export function generateQuoteReference(now: Date = new Date()): string {
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  let rand = "";
  for (let i = 0; i < 6; i += 1) rand += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `ESIL-${yy}${mm}-${rand}`;
}

export class QuoteError extends Error {
  constructor(
    message: string,
    public readonly field?: string,
  ) {
    super(message);
  }
}

export type CreatedQuote = { id: string; reference: string };

/**
 * Crée une demande de devis. Les produits, leur disponibilité et leurs tarifs
 * sont relus en base : rien de ce qui vient du navigateur (hors identifiants et
 * quantités) n'est utilisé pour les montants.
 */
export async function createQuoteRequest(input: QuoteRequest, meta: { ipHash: string | null; userAgent: string | null }): Promise<CreatedQuote> {
  const ids = input.items.map((i) => i.productId);
  const products = await prisma.product.findMany({
    where: { ...PUBLIC_PRODUCT_WHERE, id: { in: ids } },
    select: { id: true, name: true, reference: true, priceAmount: true, salePriceAmount: true, priceUnit: true, isAvailable: true, stockQuantity: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const missing = input.items.filter((i) => !byId.has(i.productId));
  if (missing.length) {
    throw new QuoteError(
      missing.length === 1
        ? "Un produit de votre sélection n'est plus proposé. Retirez-le de votre sélection puis renvoyez la demande."
        : `${missing.length} produits de votre sélection ne sont plus proposés. Retirez-les puis renvoyez la demande.`,
      "items",
    );
  }
  for (const item of input.items) {
    const p = byId.get(item.productId);
    if (p && !p.isAvailable) throw new QuoteError(`« ${p.name} » est temporairement indisponible.`, "items");
  }
  const startDate = parseDay(input.eventStartDate);
  const endDate = parseDay(input.eventEndDate);

  const estimate = computeEstimate(
    input.items.map((i) => {
      const p = byId.get(i.productId);
      return { key: i.productId, quantity: i.quantity, unitCents: p ? effectivePriceCents(p.priceAmount, p.salePriceAmount) : null, priceUnit: p?.priceUnit };
    }),
    // Durée relue depuis les dates validées de la demande, jamais depuis le panier.
    { start: input.eventStartDate, end: input.eventEndDate },
  );

  const clean = (v: string | undefined) => (v ? stripTags(v) : null);
  const baseData = {
    firstName: stripTags(input.firstName),
    lastName: stripTags(input.lastName),
    company: clean(input.company),
    email: input.email,
    phone: input.phone,
    eventType: input.eventType,
    eventStartDate: startDate,
    eventEndDate: endDate,
    deliveryAddress: stripTags(input.deliveryAddress),
    city: stripTags(input.city),
    postalCode: input.postalCode,
    comments: clean(input.comments),
    additionalInfo: clean(input.additionalInfo),
    estimatedTotal: centsToDecimalString(estimate.totalCents),
    hasUnpricedItems: estimate.hasUnpricedItems,
    consentAt: new Date(),
    ipHash: meta.ipHash,
    userAgent: meta.userAgent,
  };

  let created: CreatedQuote | null = null;
  for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
    const reference = generateQuoteReference();
    try {
      created = await prisma.$transaction(async (tx) => {
        await lockAndCheckAvailability(
          tx,
          input.items.map((i) => ({ productId: i.productId, quantity: i.quantity, name: byId.get(i.productId)?.name })),
          startDate,
          endDate,
        );
        const quote = await tx.quote.create({
          data: {
            ...baseData,
            reference,
            items: {
              create: estimate.lines.map((line) => {
                const p = byId.get(line.key);
                return {
                  productId: line.key,
                  productName: p?.name ?? "Produit",
                  productRef: p?.reference ?? null,
                  quantity: line.quantity,
                  unitPrice: line.unitCents === null ? null : centsToDecimalString(line.unitCents),
                  priceUnit: p?.priceUnit ?? null,
                  rentalUnits: line.units,
                  lineTotal: line.lineCents === null ? null : centsToDecimalString(line.lineCents),
                };
              }),
            },
            statusHistory: { create: { fromStatus: null, toStatus: "NEW", comment: "Demande reçue depuis le site" } },
            reservations: { create: input.items.map((i) => ({ productId: i.productId, quantity: i.quantity, startDate, endDate, source: "QUOTE" as const })) },
          },
          select: { id: true, reference: true },
        });
        await tx.product.updateMany({ where: { id: { in: ids } }, data: { quoteCount: { increment: 1 } } });
        return quote;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue; // collision de référence
      if (error instanceof AvailabilityError) throw new QuoteError(error.message, "items");
      throw error;
    }
  }
  if (!created) throw new Error("Impossible de générer une référence de devis unique.");

  await notifyNewQuote(created.id).catch((error: unknown) => {
    console.error("[quote] notifications non envoyées", error instanceof Error ? error.message : error);
  });
  return created;
}

async function loadEmailQuote(quoteId: string): Promise<EmailQuote | null> {
  const q = await prisma.quote.findUnique({ where: { id: quoteId }, include: { items: { orderBy: { createdAt: "asc" } } } });
  if (!q) return null;
  return {
    reference: q.reference,
    firstName: q.firstName,
    lastName: q.lastName,
    company: q.company,
    email: q.email,
    phone: q.phone,
    eventType: q.eventType,
    startDay: formatDay(q.eventStartDate),
    endDay: formatDay(q.eventEndDate),
    deliveryAddress: q.deliveryAddress,
    postalCode: q.postalCode,
    city: q.city,
    comments: q.comments,
    additionalInfo: q.additionalInfo,
    totalCents: toCents(q.estimatedTotal) ?? 0,
    hasUnpricedItems: q.hasUnpricedItems,
    items: q.items.map((i) => ({
      name: i.productName,
      reference: i.productRef,
      quantity: i.quantity,
      unitCents: toCents(i.unitPrice),
      lineCents: toCents(i.lineTotal),
      priceUnit: (i.priceUnit as PriceUnitKey | null) ?? null,
    })),
  };
}

async function brand() {
  const s = await getSiteSettings();
  return { companyName: s.companyName, siteUrl: siteUrl(), phone: s.phone, email: s.email };
}

async function notifyNewQuote(quoteId: string): Promise<void> {
  const [q, b, adminTo] = await Promise.all([loadEmailQuote(quoteId), brand(), getNotificationRecipient()]);
  if (!q) return;
  const tasks: Promise<unknown>[] = [];
  if (adminTo) {
    const mail = newQuoteAdminEmail(b, q, absoluteUrl(`/admin/devis/${quoteId}`));
    tasks.push(sendEmail({ to: adminTo, ...mail, replyTo: q.email, tag: "quote-admin" }));
  } else {
    console.warn("[quote] aucun destinataire interne configuré (réglages > e-mail de notification)");
  }
  const customer = quoteReceivedCustomerEmail(b, q);
  tasks.push(sendEmail({ to: q.email, ...customer, replyTo: b.email ?? undefined, tag: "quote-customer" }));
  await Promise.all(tasks);
}

// -----------------------------------------------------------------------------
// Administration
// -----------------------------------------------------------------------------

export type QuoteFilters = { q?: string; status?: QuoteStatus; from?: string; to?: string; page?: number };

export async function listQuotes(filters: QuoteFilters, pageSize = 25) {
  const and: Prisma.QuoteWhereInput[] = [];
  if (filters.status) and.push({ status: filters.status });
  if (filters.from) and.push({ createdAt: { gte: parseDay(filters.from) } });
  if (filters.to) and.push({ createdAt: { lt: new Date(parseDay(filters.to).getTime() + 86_400_000) } });
  const q = filters.q?.trim();
  if (q) {
    and.push({
      OR: [
        { reference: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { lastName: { contains: q, mode: "insensitive" } },
        { firstName: { contains: q, mode: "insensitive" } },
        { company: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
      ],
    });
  }
  const where: Prisma.QuoteWhereInput = { AND: and };
  const total = await prisma.quote.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, filters.page ?? 1), pageCount);
  const items = await prisma.quote.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      reference: true,
      status: true,
      firstName: true,
      lastName: true,
      company: true,
      email: true,
      eventType: true,
      eventStartDate: true,
      city: true,
      estimatedTotal: true,
      hasUnpricedItems: true,
      createdAt: true,
      _count: { select: { items: true } },
    },
  });
  return { items, total, page, pageCount };
}

export async function getQuoteDetail(id: string) {
  return prisma.quote.findUnique({
    where: { id },
    include: {
      items: { orderBy: { createdAt: "asc" }, include: { product: { select: { id: true, slug: true, status: true } } } },
      statusHistory: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } },
      notes: { orderBy: { createdAt: "desc" }, include: { author: { select: { name: true } } } },
      assignee: { select: { id: true, name: true } },
    },
  });
}

export async function updateQuoteStatus(params: { quoteId: string; status: QuoteStatusKey; comment: string | null; notifyCustomer: boolean; userId: string }) {
  const quote = await prisma.quote.findUnique({ where: { id: params.quoteId } });
  if (!quote) throw new QuoteError("Demande introuvable.");
  if (quote.status === params.status && !params.comment) return { changed: false, notified: false };

  // Réservations d'abord : si le stock ne permet plus de réactiver la demande, rien n'est modifié ni envoyé.
  const history = await prisma
    .$transaction(async (tx) => {
      await syncQuoteReservations(tx, quote, params.status);
      await tx.quote.update({ where: { id: quote.id }, data: { status: params.status } });
      return tx.quoteStatusHistory.create({
        data: { quoteId: quote.id, fromStatus: quote.status, toStatus: params.status, comment: params.comment, notified: false, userId: params.userId },
      });
    })
    .catch((error: unknown) => {
      throw error instanceof AvailabilityError ? new QuoteError(`Impossible de réactiver la demande : ${error.message}`) : error;
    });

  let notified = false;
  if (params.notifyCustomer) {
    const b = await brand();
    const mail = quoteStatusEmail(b, { reference: quote.reference, firstName: quote.firstName, status: params.status, comment: params.comment });
    const result = await sendEmail({ to: quote.email, ...mail, replyTo: b.email ?? undefined, tag: "quote-status" });
    notified = result.ok;
    if (notified) await prisma.quoteStatusHistory.update({ where: { id: history.id }, data: { notified } });
  }
  return { changed: true, notified };
}

/**
 * Statut du devis → statut de ses réservations :
 * accepté = confirmées ; refusé = annulées ; clôturé = seules les confirmées restent
 * (l'événement a eu lieu ou aura lieu) ; autres statuts = en attente.
 * Réactiver des réservations annulées revérifie le stock.
 */
async function syncQuoteReservations(tx: Prisma.TransactionClient, quote: { id: string; eventStartDate: Date; eventEndDate: Date }, status: QuoteStatusKey) {
  if (status === "REJECTED") {
    await tx.reservation.updateMany({ where: { quoteId: quote.id }, data: { status: "CANCELLED" } });
    return;
  }
  if (status === "CLOSED") {
    await tx.reservation.updateMany({ where: { quoteId: quote.id, status: "PENDING" }, data: { status: "CANCELLED" } });
    return;
  }
  const revived = await tx.reservation.findMany({
    where: { quoteId: quote.id, status: "CANCELLED" },
    select: { productId: true, quantity: true, product: { select: { name: true } } },
  });
  if (revived.length) {
    await lockAndCheckAvailability(tx, revived.map((r) => ({ productId: r.productId, quantity: r.quantity, name: r.product.name })), quote.eventStartDate, quote.eventEndDate);
  }
  await tx.reservation.updateMany({ where: { quoteId: quote.id }, data: { status: status === "ACCEPTED" ? "CONFIRMED" : "PENDING" } });
}

export async function addQuoteNote(quoteId: string, body: string, authorId: string) {
  return prisma.quoteNote.create({ data: { quoteId, body: stripTags(body), authorId } });
}

export async function assignQuote(quoteId: string, assigneeId: string | null) {
  return prisma.quote.update({ where: { id: quoteId }, data: { assigneeId } });
}

export async function deleteQuote(quoteId: string) {
  return prisma.quote.delete({ where: { id: quoteId } });
}

/** Recherche de demandes contenant un produit (utile depuis la fiche produit admin). */
export async function countQuotesForProduct(productId: string) {
  return prisma.quoteItem.count({ where: { productId } });
}

