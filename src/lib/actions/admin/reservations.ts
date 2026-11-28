"use server";

import { prisma } from "@/lib/db/prisma";
import { audit } from "@/lib/services/audit";
import { cancelReservation, createManualReservation } from "@/lib/services/availability";
import { stripTags } from "@/lib/security/sanitize";
import { parseDay } from "@/lib/utils/dates";
import { reservationSchema } from "@/lib/validation/admin";
import { idSchema } from "@/lib/validation/common";
import { formDataToObject, guarded, zodFieldErrors, type ActionState } from "./helpers";

export async function createReservationAction(productId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("reservations:manage", async (user) => {
    idSchema.parse(productId);
    const parsed = reservationSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "Données invalides.", fieldErrors: zodFieldErrors(parsed.error) };
    if (!(await prisma.product.findUnique({ where: { id: productId }, select: { id: true } }))) return { ok: false, message: "Produit introuvable." };
    const r = await createManualReservation({
      productId,
      source: parsed.data.source,
      quantity: parsed.data.quantity,
      startDate: parseDay(parsed.data.startDate),
      endDate: parseDay(parsed.data.endDate),
      note: parsed.data.note ? stripTags(parsed.data.note) : null,
      userId: user.id,
    });
    await audit({ userId: user.id, action: "reservation.create", entityType: "Reservation", entityId: r.id, details: { productId, source: r.source, quantity: r.quantity, start: parsed.data.startDate, end: parsed.data.endDate } });
    return { ok: true, message: parsed.data.source === "MAINTENANCE" ? "Indisponibilité enregistrée." : "Réservation enregistrée." };
  });
}

export async function cancelReservationAction(id: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("reservations:manage", async (user) => {
    idSchema.parse(id);
    await cancelReservation(id);
    await audit({ userId: user.id, action: "reservation.cancel", entityType: "Reservation", entityId: id });
    return { ok: true, message: "Réservation annulée." };
  });
}
