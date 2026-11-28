"use client";

import { QUOTE_STATUSES, QUOTE_STATUS_LABELS } from "@/config/business";
import { addQuoteNoteAction, assignQuoteAction, updateQuoteStatusAction } from "@/lib/actions/admin/quotes";
import { ActionForm, ActionMessage, FieldErr, SubmitButton } from "./form-controls";
import { adminInput } from "./ui";
import { cn } from "@/lib/utils/cn";

export function QuoteStatusForm({ quoteId, status }: { quoteId: string; status: string }) {
  return (
    <ActionForm action={updateQuoteStatusAction.bind(null, quoteId)} className="space-y-3">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <label htmlFor="q-status" className="block text-sm font-semibold">Nouveau statut</label>
          <select id="q-status" name="status" defaultValue={status} className={cn(adminInput, "w-full")}>
            {QUOTE_STATUSES.map((s) => <option key={s} value={s}>{QUOTE_STATUS_LABELS[s]}</option>)}
          </select>
          <label htmlFor="q-comment" className="block text-sm font-semibold">Commentaire (facultatif)</label>
          <textarea id="q-comment" name="comment" rows={3} className={cn(adminInput, "h-auto w-full py-2")} placeholder="Visible par le client s'il est notifié" />
          <FieldErr state={state} name="comment" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="notifyCustomer" className="size-4 accent-lime" /> Notifier le client par e-mail
          </label>
          <SubmitButton className="w-full">Mettre à jour</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function QuoteNoteForm({ quoteId }: { quoteId: string }) {
  return (
    <ActionForm action={addQuoteNoteAction.bind(null, quoteId)} resetOnSuccess className="space-y-3">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <label htmlFor="note" className="sr-only">Note interne</label>
          <textarea id="note" name="body" rows={3} required placeholder="Note interne (jamais visible par le client)" className={cn(adminInput, "h-auto w-full py-2")} />
          <SubmitButton variant="outline">Ajouter la note</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function QuoteAssignForm({ quoteId, assigneeId, users }: { quoteId: string; assigneeId: string | null; users: { id: string; name: string }[] }) {
  return (
    <ActionForm action={assignQuoteAction.bind(null, quoteId)} className="flex gap-2">
      {(state) => (
        <>
          <label htmlFor="assignee" className="sr-only">Responsable</label>
          <select id="assignee" name="assigneeId" defaultValue={assigneeId ?? ""} className={cn(adminInput, "min-w-0 flex-1")}>
            <option value="">Non attribuée</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <SubmitButton variant="outline">OK</SubmitButton>
          {state.message && !state.ok ? <span className="text-xs text-danger">{state.message}</span> : null}
        </>
      )}
    </ActionForm>
  );
}
