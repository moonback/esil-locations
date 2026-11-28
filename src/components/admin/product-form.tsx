"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { PRICE_UNIT_LABELS, PRICE_UNITS, PRODUCT_STATUS_LABELS } from "@/config/business";
import { type ActionState } from "@/lib/actions/admin/types";
import { adminInput } from "./ui";
import { ActionForm, ActionMessage, FieldErr, SubmitButton } from "./form-controls";
import { cn } from "@/lib/utils/cn";

export type ProductFormDefaults = {
  name: string;
  slug: string;
  reference: string;
  shortDescription: string;
  description: string;
  additionalInfo: string;
  priceAmount: string;
  salePriceAmount: string;
  priceUnit: string;
  priceNote: string;
  depositAmount: string;
  status: string;
  isAvailable: boolean;
  isFeatured: boolean;
  stockQuantity: string;
  categoryId: string;
  metaTitle: string;
  metaDescription: string;
  tags: string;
  relatedIds: string[];
};

type Option = { id: string; label: string };

const label = "mb-1.5 block text-sm font-semibold";
const area = cn(adminInput, "h-auto min-h-28 w-full py-2 font-mono text-[0.8rem] leading-relaxed");

function RelatedPicker({ options, initial }: { options: Option[]; initial: string[] }) {
  const [selected, setSelected] = useState<string[]>(initial);
  const [q, setQ] = useState("");
  const byId = useMemo(() => new Map(options.map((o) => [o.id, o.label])), [options]);
  const matches = q.trim().length >= 2 ? options.filter((o) => !selected.includes(o.id) && o.label.toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];
  return (
    <div>
      {selected.map((id) => (
        <input key={id} type="hidden" name="relatedIds" value={id} />
      ))}
      <ul className="mb-2 flex flex-wrap gap-2">
        {selected.map((id) => (
          <li key={id} className="inline-flex items-center gap-1 rounded-full bg-violet/20 py-1 pr-1 pl-3 text-xs font-semibold">
            {byId.get(id) ?? id}
            <button type="button" onClick={() => setSelected((s) => s.filter((x) => x !== id))} className="grid size-5 place-items-center rounded-full hover:bg-white/10" aria-label={`Retirer ${byId.get(id) ?? ""}`}>
              <X className="size-3" />
            </button>
          </li>
        ))}
      </ul>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un produit à associer…" className={cn(adminInput, "w-full")} aria-label="Rechercher un produit à associer" />
      {matches.length ? (
        <ul className="mt-1 max-h-56 overflow-y-auto rounded-xl border border-white/10 bg-ink">
          {matches.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm hover:bg-white/5"
                onClick={() => {
                  setSelected((s) => (s.length >= 12 ? s : [...s, o.id]));
                  setQ("");
                }}
              >
                {o.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-1 text-xs text-muted">12 maximum. Complétés automatiquement par des produits de la même catégorie sur le site.</p>
    </div>
  );
}

export function ProductForm({
  action,
  defaults,
  categories,
  productOptions,
  canEditStatus = true,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  defaults: ProductFormDefaults;
  categories: Option[];
  productOptions: Option[];
  canEditStatus?: boolean;
}) {
  return (
    <ActionForm action={action} className="grid gap-6 xl:grid-cols-3">
      {(state) => (
        <>
          <div className="space-y-6 xl:col-span-2">
            <ActionMessage state={state} />
            <section className="space-y-4 rounded-3xl border border-white/8 bg-ink-2 p-6">
              <div>
                <label htmlFor="name" className={label}>Nom *</label>
                <input id="name" name="name" defaultValue={defaults.name} required className={cn(adminInput, "w-full")} />
                <FieldErr state={state} name="name" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="slug" className={label}>Slug (URL)</label>
                  <input id="slug" name="slug" defaultValue={defaults.slug} placeholder="généré depuis le nom" className={cn(adminInput, "w-full font-mono")} />
                  <p className="mt-1 text-xs text-muted">Modifier le slug crée automatiquement une redirection 301.</p>
                  <FieldErr state={state} name="slug" />
                </div>
                <div>
                  <label htmlFor="reference" className={label}>Référence</label>
                  <input id="reference" name="reference" defaultValue={defaults.reference} className={cn(adminInput, "w-full font-mono")} />
                  <FieldErr state={state} name="reference" />
                </div>
              </div>
              <div>
                <label htmlFor="shortDescription" className={label}>Description courte</label>
                <textarea id="shortDescription" name="shortDescription" defaultValue={defaults.shortDescription} rows={4} className={area} />
                <FieldErr state={state} name="shortDescription" />
              </div>
              <div>
                <label htmlFor="description" className={label}>Description complète</label>
                <textarea id="description" name="description" defaultValue={defaults.description} rows={14} className={area} />
                <p className="mt-1 text-xs text-muted">HTML simple accepté : &lt;p&gt;, &lt;strong&gt;, &lt;em&gt;, &lt;ul&gt;/&lt;li&gt;, &lt;h2&gt;-&lt;h4&gt;, &lt;a&gt;, vidéos YouTube. Tout autre balisage est retiré.</p>
                <FieldErr state={state} name="description" />
              </div>
              <div>
                <label htmlFor="additionalInfo" className={label}>Informations complémentaires</label>
                <textarea id="additionalInfo" name="additionalInfo" defaultValue={defaults.additionalInfo} rows={5} className={area} />
              </div>
            </section>

            <section className="space-y-4 rounded-3xl border border-white/8 bg-ink-2 p-6">
              <h2 className="font-sans text-lg font-bold tracking-normal">Produits associés</h2>
              <RelatedPicker options={productOptions} initial={defaults.relatedIds} />
              <FieldErr state={state} name="relatedIds" />
            </section>

            <section className="space-y-4 rounded-3xl border border-white/8 bg-ink-2 p-6">
              <h2 className="font-sans text-lg font-bold tracking-normal">Référencement</h2>
              <div>
                <label htmlFor="metaTitle" className={label}>Titre SEO (70 car. max)</label>
                <input id="metaTitle" name="metaTitle" defaultValue={defaults.metaTitle} maxLength={70} className={cn(adminInput, "w-full")} />
                <FieldErr state={state} name="metaTitle" />
              </div>
              <div>
                <label htmlFor="metaDescription" className={label}>Meta description (170 car. max)</label>
                <textarea id="metaDescription" name="metaDescription" defaultValue={defaults.metaDescription} maxLength={170} rows={2} className={cn(adminInput, "h-auto w-full py-2")} />
                <FieldErr state={state} name="metaDescription" />
              </div>
              <div>
                <label htmlFor="tags" className={label}>Mots-clés (séparés par des virgules)</label>
                <input id="tags" name="tags" defaultValue={defaults.tags} className={cn(adminInput, "w-full")} />
                <p className="mt-1 text-xs text-muted">Utilisés par la recherche du catalogue.</p>
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="space-y-4 rounded-3xl border border-white/8 bg-ink-2 p-6">
              <div>
                <label htmlFor="status" className={label}>Statut</label>
                <select id="status" name="status" defaultValue={defaults.status} disabled={!canEditStatus} className={cn(adminInput, "w-full")}>
                  {Object.entries(PRODUCT_STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-3 text-sm">
                <input type="checkbox" name="isAvailable" defaultChecked={defaults.isAvailable} className="size-4 accent-lime" /> Disponible à la demande
              </label>
              <label className="flex items-center gap-3 text-sm">
                <input type="checkbox" name="isFeatured" defaultChecked={defaults.isFeatured} className="size-4 accent-lime" /> Mis en avant (accueil)
              </label>
              <div>
                <label htmlFor="categoryId" className={label}>Catégorie</label>
                <select id="categoryId" name="categoryId" defaultValue={defaults.categoryId} className={cn(adminInput, "w-full")}>
                  <option value="">— Aucune —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stockQuantity" className={label}>Quantité maximale demandable</label>
                <input id="stockQuantity" name="stockQuantity" inputMode="numeric" defaultValue={defaults.stockQuantity} placeholder="illimitée" className={cn(adminInput, "w-full")} />
                <FieldErr state={state} name="stockQuantity" />
              </div>
            </section>

            <section className="space-y-4 rounded-3xl border border-white/8 bg-ink-2 p-6">
              <h2 className="font-sans text-lg font-bold tracking-normal">Tarifs indicatifs</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="priceAmount" className={label}>Tarif (€)</label>
                  <input id="priceAmount" name="priceAmount" inputMode="decimal" defaultValue={defaults.priceAmount} placeholder="sur devis" className={cn(adminInput, "w-full")} />
                  <FieldErr state={state} name="priceAmount" />
                </div>
                <div>
                  <label htmlFor="salePriceAmount" className={label}>Promo (€)</label>
                  <input id="salePriceAmount" name="salePriceAmount" inputMode="decimal" defaultValue={defaults.salePriceAmount} className={cn(adminInput, "w-full")} />
                  <FieldErr state={state} name="salePriceAmount" />
                </div>
              </div>
              <div>
                <label htmlFor="priceUnit" className={label}>Unité</label>
                <select id="priceUnit" name="priceUnit" defaultValue={defaults.priceUnit} className={cn(adminInput, "w-full")}>
                  {PRICE_UNITS.map((u) => (
                    <option key={u} value={u}>{PRICE_UNIT_LABELS[u]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="priceNote" className={label}>Précision affichée</label>
                <input id="priceNote" name="priceNote" defaultValue={defaults.priceNote} placeholder="ex. Tarif HT" className={cn(adminInput, "w-full")} />
              </div>
              <div>
                <label htmlFor="depositAmount" className={label}>Caution indicative (€)</label>
                <input id="depositAmount" name="depositAmount" inputMode="decimal" defaultValue={defaults.depositAmount} className={cn(adminInput, "w-full")} />
                <FieldErr state={state} name="depositAmount" />
              </div>
            </section>
            <div className="sticky bottom-4 rounded-3xl border border-white/10 bg-ink/90 p-4 backdrop-blur">
              <SubmitButton className="w-full" pendingLabel="Enregistrement…">Enregistrer</SubmitButton>
            </div>
          </div>
        </>
      )}
    </ActionForm>
  );
}
