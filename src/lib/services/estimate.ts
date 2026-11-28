import { toCents } from "@/lib/utils/money";
import { VAT_RATE_BP } from "@/config/business";

/** Tarif retenu pour l'estimation : promotionnel s'il est valide, sinon normal. */
export function effectivePriceCents(
  priceAmount: string | { toString(): string } | null | undefined,
  salePriceAmount: string | { toString(): string } | null | undefined,
): number | null {
  const regular = toCents(priceAmount ?? null);
  const sale = toCents(salePriceAmount ?? null);
  if (regular === null) return null;
  if (sale !== null && sale < regular) return sale;
  return regular;
}

/** Période de location au format YYYY-MM-DD, bornes incluses (comme les réservations). */
export type RentalPeriod = { start: string; end: string };

/** Nombre de jours facturés, bornes incluses (12 → 13 juin = 2 jours). Null si la période est invalide. */
export function rentalDays(period: RentalPeriod | null | undefined): number | null {
  if (!period?.start || !period.end) return null;
  const ms = Date.parse(`${period.end}T00:00:00Z`) - Date.parse(`${period.start}T00:00:00Z`);
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 86_400_000) + 1 : null;
}

/**
 * Nombre d'unités de location facturées selon l'unité de prix et la durée.
 * Sans période connue, une seule unité (tarif indicatif « par unité de location »).
 */
export function rentalUnits(priceUnit: string | null | undefined, days: number | null): number {
  if (days === null) return 1;
  switch (priceUnit) {
    case "PER_DAY":
      return days;
    case "PER_WEEK":
      return Math.ceil(days / 7);
    case "PER_WEEKEND":
      // shortcut: un week-end = tranche de 3 jours (ven.–dim.) quel que soit le jour de départ, à revoir avec la décision D1 (ROADMAP).
      return Math.ceil(days / 3);
    default:
      return 1; // PER_EVENT, FLAT
  }
}

/** TVA comprise dans un montant TTC, arrondie au centime (calculée une fois sur le total). */
export function includedVatCents(totalCents: number, rateBp = VAT_RATE_BP): number {
  return Math.round((totalCents * rateBp) / (10_000 + rateBp));
}

export type EstimateLineInput = { key: string; quantity: number; unitCents: number | null; priceUnit?: string | null; depositCents?: number | null };
export type EstimateLine = EstimateLineInput & { units: number; lineCents: number | null };
export type Estimate = {
  lines: EstimateLine[];
  /** Jours de location (bornes incluses), null sans période */
  days: number | null;
  totalCents: number;
  vatCents: number;
  depositCents: number;
  pricedCount: number;
  unpricedCount: number;
  hasUnpricedItems: boolean;
};

/**
 * Estimation = Σ (tarif unitaire × unités de location × quantité) pour les lignes tarifées.
 * Les lignes sans tarif (« sur devis ») sont exclues du total et signalées.
 * Les tarifs sont TTC : la TVA est extraite du total. Caution = Σ (caution × quantité).
 */
export function computeEstimate(items: EstimateLineInput[], period?: RentalPeriod | null): Estimate {
  const days = rentalDays(period);
  let totalCents = 0;
  let depositCents = 0;
  let pricedCount = 0;
  let unpricedCount = 0;
  const lines = items.map((item) => {
    const quantity = Math.max(0, Math.trunc(item.quantity));
    const units = rentalUnits(item.priceUnit, days);
    depositCents += (item.depositCents ?? 0) * quantity;
    if (item.unitCents === null) {
      unpricedCount += 1;
      return { ...item, quantity, units, lineCents: null };
    }
    const lineCents = item.unitCents * units * quantity;
    totalCents += lineCents;
    pricedCount += 1;
    return { ...item, quantity, units, lineCents };
  });
  return { lines, days, totalCents, vatCents: includedVatCents(totalCents), depositCents, pricedCount, unpricedCount, hasUnpricedItems: unpricedCount > 0 };
}
