"use client";

import { type ActionState } from "@/lib/actions/admin/types";
import { ActionForm, ActionMessage, FieldErr, SubmitButton } from "./form-controls";
import { adminInput } from "./ui";
import { cn } from "@/lib/utils/cn";

export type CategoryDefaults = { name: string; slug: string; description: string; seoContent: string; metaTitle: string; metaDescription: string; position: string; isVisible: boolean; parentId: string };
const label = "mb-1.5 block text-sm font-semibold";

export function CategoryForm({ action, defaults, parents, compact = false }: { action: (s: ActionState, f: FormData) => Promise<ActionState>; defaults: CategoryDefaults; parents: { id: string; label: string }[]; compact?: boolean }) {
  return (
    <ActionForm action={action} resetOnSuccess={compact} className="space-y-4">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <div className={cn("grid gap-4", !compact && "sm:grid-cols-2")}>
            <div>
              <label htmlFor="c-name" className={label}>Nom *</label>
              <input id="c-name" name="name" defaultValue={defaults.name} required className={cn(adminInput, "w-full")} />
              <FieldErr state={state} name="name" />
            </div>
            <div>
              <label htmlFor="c-slug" className={label}>Slug</label>
              <input id="c-slug" name="slug" defaultValue={defaults.slug} placeholder="automatique" className={cn(adminInput, "w-full font-mono")} />
              <FieldErr state={state} name="slug" />
            </div>
            <div>
              <label htmlFor="c-parent" className={label}>Catégorie parente</label>
              <select id="c-parent" name="parentId" defaultValue={defaults.parentId} className={cn(adminInput, "w-full")}>
                <option value="">— Catégorie principale —</option>
                {parents.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
              <FieldErr state={state} name="parentId" />
            </div>
            <div>
              <label htmlFor="c-position" className={label}>Ordre d&apos;affichage</label>
              <input id="c-position" name="position" inputMode="numeric" defaultValue={defaults.position} className={cn(adminInput, "w-full")} />
            </div>
          </div>
          <div>
            <label htmlFor="c-desc" className={label}>Description (introduction de la page)</label>
            <textarea id="c-desc" name="description" defaultValue={defaults.description} rows={3} className={cn(adminInput, "h-auto w-full py-2")} />
          </div>
          {!compact ? (
            <>
              <div>
                <label htmlFor="c-seo" className={label}>Texte SEO (bas de page, HTML simple)</label>
                <textarea id="c-seo" name="seoContent" defaultValue={defaults.seoContent} rows={8} className={cn(adminInput, "h-auto w-full py-2 font-mono text-xs")} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="c-mt" className={label}>Titre SEO</label>
                  <input id="c-mt" name="metaTitle" defaultValue={defaults.metaTitle} maxLength={70} className={cn(adminInput, "w-full")} />
                  <FieldErr state={state} name="metaTitle" />
                </div>
                <div>
                  <label htmlFor="c-md" className={label}>Meta description</label>
                  <input id="c-md" name="metaDescription" defaultValue={defaults.metaDescription} maxLength={170} className={cn(adminInput, "w-full")} />
                  <FieldErr state={state} name="metaDescription" />
                </div>
              </div>
            </>
          ) : null}
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="isVisible" defaultChecked={defaults.isVisible} className="size-4 accent-lime" /> Visible sur le site
          </label>
          <SubmitButton>{compact ? "Créer la catégorie" : "Enregistrer"}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
