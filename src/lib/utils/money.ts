/**
 * Calculs monétaires en centimes entiers : aucune opération en virgule flottante
 * sur les montants. Les mêmes fonctions servent au panier (affichage) et au
 * serveur (montants enregistrés), ce qui garantit des résultats identiques.
 */

const MAX_CENTS = 9_999_999_999; // 99 999 999,99 €

/** Convertit "12.5", "12,50", 12.5 ou un Decimal (via toString) en centimes. Null si invalide. */
export function toCents(value: string | number | { toString(): string } | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const raw = (typeof value === "number" ? value.toFixed(2) : value.toString()).trim().replace(/\s/g, "").replace(",", ".");
  if (raw === "") return null;
  const match = /^(\d+)(?:\.(\d{1,}))?$/.exec(raw);
  if (!match) return null;
  const units = Number(match[1]);
  const decimals = (match[2] ?? "").padEnd(2, "0");
  // arrondi au centime (demi vers le haut) sur la 3e décimale éventuelle
  let cents = units * 100 + Number(decimals.slice(0, 2));
  if (decimals.length > 2 && Number(decimals[2]) >= 5) cents += 1;
  if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) return null;
  return cents;
}

/** Centimes → chaîne décimale "12.50" (format attendu par Prisma Decimal). */
export function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

const formatter = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const formatterNoCents = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/** Centimes → "1 234,50 €" (sans décimales si le montant est rond). */
export function formatCents(cents: number): string {
  return cents % 100 === 0 ? formatterNoCents.format(cents / 100) : formatter.format(cents / 100);
}

export function formatPrice(value: string | number | { toString(): string } | null | undefined): string | null {
  const cents = toCents(value);
  return cents === null ? null : formatCents(cents);
}
