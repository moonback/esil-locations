"use client";

import { RESERVATION_SOURCE_LABELS } from "@/config/business";
import { cancelReservationAction, createReservationAction } from "@/lib/actions/admin/reservations";
import { cn } from "@/lib/utils/cn";
import { ActionForm, ActionMessage, FieldErr, SubmitButton } from "./form-controls";
import { adminInput } from "./ui";

export function ReservationForm({ productId, today }: { productId: string; today: string }) {
  return (
    <ActionForm action={createReservationAction.bind(null, productId)} resetOnSuccess className="space-y-3">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <div className="grid gap-3 sm:grid-cols-[1.4fr_0.6fr_1fr_1fr]">
            <label className="text-sm font-semibold">
              Type
              <select name="source" defaultValue="MANUAL" className={cn(adminInput, "mt-1 w-full")}>
                <option value="MANUAL">{RESERVATION_SOURCE_LABELS.MANUAL}</option>
                <option value="MAINTENANCE">{RESERVATION_SOURCE_LABELS.MAINTENANCE}</option>
              </select>
            </label>
            <label className="text-sm font-semibold">
              Quantité
              <input name="quantity" type="number" min={1} max={999} defaultValue={1} required className={cn(adminInput, "mt-1 w-full")} />
              <FieldErr state={state} name="quantity" />
            </label>
            <label className="text-sm font-semibold">
              Du
              <input name="startDate" type="date" min={today} required className={cn(adminInput, "mt-1 w-full")} />
              <FieldErr state={state} name="startDate" />
            </label>
            <label className="text-sm font-semibold">
              Au
              <input name="endDate" type="date" min={today} required className={cn(adminInput, "mt-1 w-full")} />
              <FieldErr state={state} name="endDate" />
            </label>
          </div>
          <input name="note" maxLength={300} placeholder="Note (client, motif…)" aria-label="Note" className={cn(adminInput, "w-full")} />
          <SubmitButton>Ajouter</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function CancelReservationButton({ id }: { id: string }) {
  return (
    <ActionForm action={cancelReservationAction.bind(null, id)} confirm="Annuler cette réservation ? Le matériel redevient disponible sur la période.">
      {(state) => (
        <>
          <button type="submit" className="text-xs text-muted hover:text-danger">Annuler</button>
          {!state.ok && state.message ? <span role="alert" className="ml-2 text-xs text-danger">{state.message}</span> : null}
        </>
      )}
    </ActionForm>
  );
}
