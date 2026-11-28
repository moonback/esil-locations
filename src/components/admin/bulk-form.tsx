"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, type ReactNode } from "react";
import { bulkStatusAction } from "@/lib/actions/admin/products";
import { ActionMessage, SubmitButton } from "./form-controls";
import { adminInput } from "./ui";

/** Formulaire d'actions groupées : les cases « ids » des lignes du tableau en font partie. */
export function BulkStatusForm({ children }: { children: ReactNode }) {
  const [state, action] = useActionState(bulkStatusAction, { ok: false, message: null });
  const router = useRouter();
  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);
  return (
    <form action={action} className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="bulk-status" className="text-sm text-muted">Pour la sélection :</label>
        <select id="bulk-status" name="status" className={adminInput} defaultValue="PUBLISHED">
          <option value="PUBLISHED">Publier</option>
          <option value="DRAFT">Repasser en brouillon</option>
          <option value="ARCHIVED">Archiver</option>
        </select>
        <SubmitButton variant="outline">Appliquer</SubmitButton>
        <label className="ml-auto flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            className="size-4 accent-lime"
            onChange={(e) => document.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => (c.checked = e.target.checked))}
          />
          Tout sélectionner
        </label>
      </div>
      <ActionMessage state={state} />
      {children}
    </form>
  );
}
