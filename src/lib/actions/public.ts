"use server";

import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { hashIp } from "@/lib/security/crypto";
import { verifyFormToken } from "@/lib/security/form-token";
import { getClientIp, getUserAgent } from "@/lib/security/request";
import { createContactMessage } from "@/lib/services/contact";
import { effectivePriceCents } from "@/lib/services/estimate";
import { PUBLIC_PRODUCT_WHERE } from "@/lib/services/products";
import { QuoteError, createQuoteRequest } from "@/lib/services/quotes";
import { rateLimit } from "@/lib/services/rate-limit";
import { getAvailability } from "@/lib/services/availability";
import { parseDay, todayInParis } from "@/lib/utils/dates";
import { toCents } from "@/lib/utils/money";
import { MAX_RENTAL_DAYS } from "@/config/business";
import { isoDaySchema } from "@/lib/validation/common";
import { contactSchema } from "@/lib/validation/contact";
import { buildQuoteRequestSchema } from "@/lib/validation/quote";

export type FormActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function flattenErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

// -----------------------------------------------------------------------------
// Panier : informations à jour depuis la base (jamais depuis le navigateur)
// -----------------------------------------------------------------------------

export type CartRefreshItem = {
  productId: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  unitCents: number | null;
  priceUnit: string;
  depositCents: number | null;
  maxQuantity: number | null;
  isAvailable: boolean;
};

export async function refreshCartAction(ids: unknown): Promise<{ items: CartRefreshItem[]; missing: string[] }> {
  const parsed = z.array(z.string().max(40).regex(/^[a-z0-9]+$/i)).max(100).safeParse(ids);
  if (!parsed.success) return { items: [], missing: [] };
  const products = await prisma.product.findMany({
    where: { ...PUBLIC_PRODUCT_WHERE, id: { in: parsed.data } },
    select: {
      id: true,
      name: true,
      slug: true,
      priceAmount: true,
      salePriceAmount: true,
      priceUnit: true,
      depositAmount: true,
      stockQuantity: true,
      isAvailable: true,
      images: { where: { status: "READY" }, orderBy: { position: "asc" }, take: 1, select: { url: true } },
    },
  });
  const found = new Set(products.map((p) => p.id));
  return {
    items: products.map((p) => ({
      productId: p.id,
      name: p.name,
      slug: p.slug,
      imageUrl: p.images[0]?.url ?? null,
      unitCents: effectivePriceCents(p.priceAmount, p.salePriceAmount),
      priceUnit: p.priceUnit,
      depositCents: toCents(p.depositAmount),
      maxQuantity: p.stockQuantity,
      isAvailable: p.isAvailable,
    })),
    missing: parsed.data.filter((id) => !found.has(id)),
  };
}

// -----------------------------------------------------------------------------
// Disponibilité sur une période (produits publics uniquement)
// -----------------------------------------------------------------------------

const availabilityInputSchema = z
  .object({ ids: z.array(z.string().max(40).regex(/^[a-z0-9]+$/i)).min(1).max(100), start: isoDaySchema, end: isoDaySchema })
  .refine((v) => v.end >= v.start && (parseDay(v.end).getTime() - parseDay(v.start).getTime()) / 86_400_000 <= MAX_RENTAL_DAYS);

/** Exemplaires disponibles par produit ; `null` = stock non suivi (pas de limite). */
export async function checkAvailabilityAction(input: unknown): Promise<Record<string, number | null>> {
  const parsed = availabilityInputSchema.safeParse(input);
  if (!parsed.success) return {};
  const visible = await prisma.product.findMany({ where: { ...PUBLIC_PRODUCT_WHERE, id: { in: parsed.data.ids } }, select: { id: true } });
  const availability = await getAvailability(visible.map((p) => p.id), parseDay(parsed.data.start), parseDay(parsed.data.end));
  return Object.fromEntries([...availability].map(([id, a]) => [id, a.available]));
}

// -----------------------------------------------------------------------------
// Demande de devis
// -----------------------------------------------------------------------------

const SPAM_ERROR = "Votre demande n'a pas pu être vérifiée. Patientez quelques secondes puis réessayez.";

export async function submitQuoteAction(input: unknown): Promise<FormActionResult<{ reference: string }>> {
  const ipHash = hashIp(await getClientIp());
  const limiter = await rateLimit(`quote:${ipHash ?? "unknown"}`, 5, 10 * 60_000);
  if (!limiter.allowed) return { ok: false, error: "Trop de demandes envoyées. Merci de réessayer dans quelques minutes ou de nous appeler." };

  const parsed = buildQuoteRequestSchema(todayInParis()).safeParse(input);
  if (!parsed.success) {
    // Le pot de miel rempli = robot : réponse générique, sans détail.
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return { ok: false, error: SPAM_ERROR };
    return { ok: false, error: "Certains champs sont à corriger.", fieldErrors: flattenErrors(parsed.error) };
  }
  const token = verifyFormToken(parsed.data.formToken);
  if (!token.ok) {
    return { ok: false, error: token.reason === "expired" ? "La page a expiré : rechargez-la puis renvoyez votre demande." : SPAM_ERROR };
  }
  try {
    const quote = await createQuoteRequest(parsed.data, { ipHash, userAgent: await getUserAgent() });
    return { ok: true, data: { reference: quote.reference } };
  } catch (error) {
    if (error instanceof QuoteError) return { ok: false, error: error.message, fieldErrors: error.field ? { [error.field]: error.message } : undefined };
    console.error("[quote] création impossible", error instanceof Error ? error.message : error);
    return { ok: false, error: "Une erreur technique empêche l'envoi. Réessayez ou contactez-nous par téléphone." };
  }
}

// -----------------------------------------------------------------------------
// Contact
// -----------------------------------------------------------------------------

export async function submitContactAction(input: unknown): Promise<FormActionResult> {
  const ipHash = hashIp(await getClientIp());
  const limiter = await rateLimit(`contact:${ipHash ?? "unknown"}`, 5, 10 * 60_000);
  if (!limiter.allowed) return { ok: false, error: "Trop de messages envoyés. Merci de réessayer plus tard." };
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return { ok: false, error: SPAM_ERROR };
    return { ok: false, error: "Certains champs sont à corriger.", fieldErrors: flattenErrors(parsed.error) };
  }
  const token = verifyFormToken(parsed.data.formToken);
  if (!token.ok) return { ok: false, error: token.reason === "expired" ? "La page a expiré : rechargez-la puis renvoyez votre message." : SPAM_ERROR };
  try {
    await createContactMessage(parsed.data, ipHash);
    return { ok: true, data: undefined };
  } catch (error) {
    console.error("[contact] envoi impossible", error instanceof Error ? error.message : error);
    return { ok: false, error: "Une erreur technique empêche l'envoi. Réessayez ou appelez-nous." };
  }
}
