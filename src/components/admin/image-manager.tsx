"use client";

import Image from "next/image";
import { ArrowDown, ArrowUp, Trash2, Upload } from "lucide-react";
import { deleteImageAction, moveImageAction, updateImageAltAction, uploadImagesAction } from "@/lib/actions/admin/products";
import { Badge } from "@/components/ui/badge";
import { ActionForm, ActionMessage, SubmitButton } from "./form-controls";
import { adminInput } from "./ui";
import { cn } from "@/lib/utils/cn";

export type AdminImage = { id: string; url: string | null; alt: string; status: "PENDING" | "READY" | "FAILED"; sourceUrl: string | null; error: string | null; width: number | null; height: number | null };

export function ImageManager({ productId, images, maxMb }: { productId: string; images: AdminImage[]; maxMb: number }) {
  return (
    <section className="space-y-5 rounded-3xl border border-white/8 bg-ink-2 p-6">
      <h2 className="font-sans text-lg font-bold tracking-normal">Galerie photos ({images.length})</h2>
      <ActionForm action={uploadImagesAction.bind(null, productId)} resetOnSuccess className="space-y-3">
        {(state) => (
          <>
            <ActionMessage state={state} />
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-white/20 p-6 text-center text-sm transition-colors hover:border-violet">
              <Upload className="size-6 text-violet-300" aria-hidden="true" />
              <span className="font-semibold">Choisir des images</span>
              <span className="text-xs text-muted">JPEG, PNG, WebP, AVIF ou GIF — {maxMb} Mo max par fichier. Converties en WebP, métadonnées supprimées.</span>
              <input type="file" name="files" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" multiple className="text-xs file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-paper" />
            </label>
            <SubmitButton variant="outline" pendingLabel="Traitement…">Téléverser</SubmitButton>
          </>
        )}
      </ActionForm>
      <ol className="space-y-3">
        {images.map((img, i) => (
          <li key={img.id} className="flex gap-4 rounded-2xl border border-white/8 p-3">
            <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-surface">
              {img.url ? <Image src={img.url} alt="" fill sizes="80px" className="object-cover" /> : <span className="grid size-full place-items-center text-xs text-muted">—</span>}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-muted">#{i + 1}{i === 0 ? " · principale" : ""}</span>
                {img.status === "READY" ? null : <Badge tone={img.status === "PENDING" ? "warning" : "danger"}>{img.status === "PENDING" ? "En attente d'import" : "Échec"}</Badge>}
              </div>
              {img.status !== "READY" ? (
                <p className="truncate text-xs text-muted" title={img.sourceUrl ?? ""}>{img.sourceUrl}{img.error ? ` — ${img.error}` : ""}</p>
              ) : (
                <ActionForm action={updateImageAltAction.bind(null, img.id)} className="flex gap-2">
                  {() => (
                    <>
                      <label className="sr-only" htmlFor={`alt-${img.id}`}>Texte alternatif</label>
                      <input id={`alt-${img.id}`} name="alt" defaultValue={img.alt} placeholder="Texte alternatif" className={cn(adminInput, "h-9 min-w-0 flex-1 text-xs")} />
                      <SubmitButton variant="ghost" className="h-9 px-3 text-xs">OK</SubmitButton>
                    </>
                  )}
                </ActionForm>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <ActionForm action={moveImageAction.bind(null, productId, img.id, "up")}>
                {() => <button type="submit" disabled={i === 0} className="grid size-8 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30" aria-label="Monter"><ArrowUp className="size-4" /></button>}
              </ActionForm>
              <ActionForm action={moveImageAction.bind(null, productId, img.id, "down")}>
                {() => <button type="submit" disabled={i === images.length - 1} className="grid size-8 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30" aria-label="Descendre"><ArrowDown className="size-4" /></button>}
              </ActionForm>
              <ActionForm action={deleteImageAction.bind(null, img.id)} confirm="Supprimer cette image ?">
                {() => <button type="submit" className="grid size-8 place-items-center rounded-full text-muted hover:bg-danger/15 hover:text-danger" aria-label="Supprimer"><Trash2 className="size-4" /></button>}
              </ActionForm>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
