"use client";

import { publishLegacyPublicAction } from "@/lib/actions/admin/products";
import { type ActionState } from "@/lib/actions/admin/types";
import { ActionForm, ActionMessage, SubmitButton } from "./form-controls";

export function PublishLegacyButton() {
  return (
    <ActionForm action={publishLegacyPublicAction} confirm="Publier tous les brouillons importés qui étaient publics sur l'ancien site ?" className="flex items-center gap-3">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <SubmitButton variant="primary">Publier ces produits</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

/** Bouton d'action unique avec confirmation (suppression, duplication…). */
export function ActionButton({
  action,
  label,
  confirm,
  variant = "outline",
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  label: string;
  confirm?: string;
  variant?: "outline" | "danger" | "ghost" | "primary";
}) {
  return (
    <ActionForm action={action} confirm={confirm}>
      {(state) => (
        <div className="flex items-center gap-2">
          <SubmitButton variant={variant}>{label}</SubmitButton>
          {!state.ok && state.message ? <span role="alert" className="text-sm text-danger">{state.message}</span> : null}
        </div>
      )}
    </ActionForm>
  );
}
