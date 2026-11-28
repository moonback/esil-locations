import "server-only";
import { prisma } from "@/lib/db/prisma";
import { type Prisma } from "@/generated/prisma/client";
import { RESERVATION_BUFFER_DAYS } from "@/config/business";

const DAY_MS = 86_400_000;

/** Statuts qui occupent le stock. */
export const BLOCKING_STATUSES = ["PENDING", "CONFIRMED"] as const;

export type Booking = { startDate: Date; endDate: Date; quantity: number };

/**
 * Occupation maximale sur un même jour de la période [start, end] (jours inclus).
 * Deux réservations qui ne se chevauchent pas entre elles ne s'additionnent pas.
 */
export function peakUsage(bookings: Booking[], start: Date, end: Date): number {
  const overlapping = bookings.filter((b) => b.startDate <= end && b.endDate >= start);
  // Le pic est atteint au premier jour d'une réservation (ou au début de la période).
  const candidates = [start, ...overlapping.map((b) => b.startDate).filter((d) => d > start)];
  let peak = 0;
  for (const day of candidates) {
    const used = overlapping.reduce((sum, b) => (b.startDate <= day && b.endDate >= day ? sum + b.quantity : sum), 0);
    peak = Math.max(peak, used);
  }
  return peak;
}

/** Période élargie du tampon de préparation/nettoyage. */
export function withBuffer(start: Date, end: Date, bufferDays = RESERVATION_BUFFER_DAYS) {
  return { start: new Date(start.getTime() - bufferDays * DAY_MS), end: new Date(end.getTime() + bufferDays * DAY_MS) };
}

type Db = Prisma.TransactionClient;

export type ProductAvailability = { stock: number | null; available: number | null };

/**
 * Disponibilité par produit sur une période. `stock` nul = stock non suivi :
 * pas de limite (`available` nul).
 */
export async function getAvailability(productIds: string[], start: Date, end: Date, db: Db = prisma): Promise<Map<string, ProductAvailability>> {
  const products = await db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, stockQuantity: true } });
  const tracked = products.filter((p) => p.stockQuantity !== null).map((p) => p.id);
  const range = withBuffer(start, end);
  const reservations = tracked.length
    ? await db.reservation.findMany({
        where: { productId: { in: tracked }, status: { in: [...BLOCKING_STATUSES] }, startDate: { lte: range.end }, endDate: { gte: range.start } },
        select: { productId: true, startDate: true, endDate: true, quantity: true },
      })
    : [];
  const result = new Map<string, ProductAvailability>();
  for (const p of products) {
    if (p.stockQuantity === null) {
      result.set(p.id, { stock: null, available: null });
      continue;
    }
    const used = peakUsage(reservations.filter((r) => r.productId === p.id), range.start, range.end);
    result.set(p.id, { stock: p.stockQuantity, available: Math.max(0, p.stockQuantity - used) });
  }
  return result;
}

export class AvailabilityError extends Error {}

/**
 * À appeler dans une transaction, avant d'écrire les réservations : verrouille
 * les produits (ordre fixe, pas d'interblocage) pour qu'une demande concurrente
 * attende puis relise l'occupation à jour.
 */
export async function lockAndCheckAvailability(
  tx: Db,
  lines: { productId: string; quantity: number; name?: string }[],
  start: Date,
  end: Date,
): Promise<void> {
  const ids = [...new Set(lines.map((l) => l.productId))].sort();
  if (!ids.length) return;
  await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ANY(${ids}::text[]) ORDER BY id FOR UPDATE`;
  const availability = await getAvailability(ids, start, end, tx);
  for (const line of lines) {
    const a = availability.get(line.productId);
    if (!a || a.available === null || line.quantity <= a.available) continue;
    const label = line.name ? `« ${line.name} »` : "Ce produit";
    throw new AvailabilityError(
      a.available === 0
        ? `${label} n'est plus disponible sur ces dates.`
        : `${label} : ${a.available} exemplaire(s) disponible(s) sur ces dates.`,
    );
  }
}

// -----------------------------------------------------------------------------
// Administration
// -----------------------------------------------------------------------------

/** Réservations d'un produit qui ne sont pas encore terminées (les plus proches d'abord). */
export async function listProductReservations(productId: string, from: Date) {
  return prisma.reservation.findMany({
    where: { productId, endDate: { gte: from } },
    orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
    take: 100,
    include: { quote: { select: { id: true, reference: true, lastName: true, firstName: true } }, createdBy: { select: { name: true } } },
  });
}

/**
 * Réservation manuelle : vérifie le stock comme une demande du site.
 * Maintenance : enregistrée sans contrôle (le matériel est indisponible de fait).
 */
export async function createManualReservation(input: { productId: string; source: "MANUAL" | "MAINTENANCE"; quantity: number; startDate: Date; endDate: Date; note: string | null; userId: string }) {
  return prisma.$transaction(async (tx) => {
    if (input.source === "MANUAL") await lockAndCheckAvailability(tx, [{ productId: input.productId, quantity: input.quantity }], input.startDate, input.endDate);
    return tx.reservation.create({
      data: {
        productId: input.productId,
        source: input.source,
        status: "CONFIRMED",
        quantity: input.quantity,
        startDate: input.startDate,
        endDate: input.endDate,
        note: input.note,
        createdById: input.userId,
      },
    });
  });
}

/** Seules les saisies manuelles s'annulent ici ; celles d'un devis suivent le statut du devis. */
export async function cancelReservation(id: string) {
  const { count } = await prisma.reservation.updateMany({ where: { id, quoteId: null }, data: { status: "CANCELLED" } });
  if (!count) throw new AvailabilityError("Réservation introuvable ou liée à une demande de devis (changez plutôt le statut de la demande).");
}
