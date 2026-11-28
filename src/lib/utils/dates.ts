const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "long", year: "numeric", timeZone: "Europe/Paris" });
const dateTimeFmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });
const shortFmt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });

export function formatDate(date: Date): string {
  return dateFmt.format(date);
}
export function formatDateTime(date: Date): string {
  return dateTimeFmt.format(date);
}
/** Pour les colonnes @db.Date (stockées à minuit UTC). */
export function formatDay(date: Date): string {
  return shortFmt.format(date);
}
/** "2026-07-14" → Date à minuit UTC (sans décalage de fuseau). */
export function parseDay(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}
/** Date du jour (Europe/Paris) au format YYYY-MM-DD. */
export function todayInParis(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(now);
}
