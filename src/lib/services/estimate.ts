import { toCents } from "@/lib/utils/money";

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

export type EstimateLineInput = { key: string; quantity: number; unitCents: number | null };
export type EstimateLine = EstimateLineInput & { lineCents: number | null };
export type Estimate = {
  lines: EstimateLine[];
  totalCents: number;
  pricedCount: number;
  unpricedCount: number;
  hasUnpricedItems: boolean;
};

/**
 * Estimation indicative = Σ (tarif unitaire × quantité) pour les lignes tarifées.
 * Les lignes sans tarif (« sur devis ») sont exclues du total et signalées.
 * Aucune durée n'est appliquée : les tarifs indicatifs s'entendent par unité de location.
 */
export function computeEstimate(items: EstimateLineInput[]): Estimate {
  let totalCents = 0;
  let pricedCount = 0;
  let unpricedCount = 0;
  const lines = items.map((item) => {
    const quantity = Math.max(0, Math.trunc(item.quantity));
    if (item.unitCents === null) {
      unpricedCount += 1;
      return { ...item, quantity, lineCents: null };
    }
    const lineCents = item.unitCents * quantity;
    totalCents += lineCents;
    pricedCount += 1;
    return { ...item, quantity, lineCents };
  });
  return { lines, totalCents, pricedCount, unpricedCount, hasUnpricedItems: unpricedCount > 0 };
}
