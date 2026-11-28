"use server";

import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { audit } from "@/lib/services/audit";
import { addQuoteNote, assignQuote, deleteQuote, updateQuoteStatus } from "@/lib/services/quotes";
import { quoteNoteSchema, quoteStatusSchema } from "@/lib/validation/admin";
import { idSchema } from "@/lib/validation/common";
import { formDataToObject, guarded, zodFieldErrors, type ActionState } from "./helpers";

export async function updateQuoteStatusAction(quoteId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("quotes:update", async (user) => {
    idSchema.parse(quoteId);
    const parsed = quoteStatusSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "Données invalides.", fieldErrors: zodFieldErrors(parsed.error) };
    const res = await updateQuoteStatus({ quoteId, status: parsed.data.status, comment: parsed.data.comment ?? null, notifyCustomer: parsed.data.notifyCustomer, userId: user.id });
    if (!res.changed) return { ok: true, message: "Aucun changement." };
    await audit({ userId: user.id, action: "quote.status", entityType: "Quote", entityId: quoteId, details: { status: parsed.data.status, notified: res.notified } });
    return {
      ok: true,
      message: parsed.data.notifyCustomer ? (res.notified ? "Statut mis à jour, client notifié." : "Statut mis à jour, mais l'e-mail au client n'a pas pu être envoyé.") : "Statut mis à jour.",
    };
  });
}

export async function addQuoteNoteAction(quoteId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("quotes:update", async (user) => {
    idSchema.parse(quoteId);
    const parsed = quoteNoteSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "La note est vide.", fieldErrors: zodFieldErrors(parsed.error) };
    await addQuoteNote(quoteId, parsed.data.body, user.id);
    await audit({ userId: user.id, action: "quote.note", entityType: "Quote", entityId: quoteId });
    return { ok: true, message: "Note ajoutée." };
  });
}

export async function assignQuoteAction(quoteId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("quotes:update", async (user) => {
    idSchema.parse(quoteId);
    const raw = z.string().optional().parse(formData.get("assigneeId") ?? undefined);
    const assigneeId = raw ? idSchema.parse(raw) : null;
    if (assigneeId && !(await prisma.user.findFirst({ where: { id: assigneeId, isActive: true } }))) return { ok: false, message: "Utilisateur introuvable." };
    await assignQuote(quoteId, assigneeId);
    await audit({ userId: user.id, action: "quote.assign", entityType: "Quote", entityId: quoteId, details: { assigneeId } });
    return { ok: true, message: "Responsable mis à jour." };
  });
}

export async function deleteQuoteAction(quoteId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("quotes:delete", async (user) => {
    idSchema.parse(quoteId);
    const q = await deleteQuote(quoteId);
    await audit({ userId: user.id, action: "quote.delete", entityType: "Quote", entityId: quoteId, details: { reference: q.reference } });
    return { ok: true, message: "Demande supprimée.", redirectTo: "/admin/devis" };
  });
}
