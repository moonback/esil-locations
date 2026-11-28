"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { applyProposalsAction, deleteRedirectAction, importRedirectsCsvAction, proposeRedirectsAction, saveRedirectAction } from "@/lib/actions/admin/redirects";
import { type RedirectProposal } from "@/lib/services/redirect-mapping-types";
import { buttonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ActionForm, ActionMessage, FieldErr, SubmitButton } from "./form-controls";
import { adminInput } from "./ui";
import { cn } from "@/lib/utils/cn";

export function RedirectForm() {
  return (
    <ActionForm action={saveRedirectAction} resetOnSuccess className="space-y-3">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <div>
            <label htmlFor="fromPath" className="mb-1 block text-sm font-semibold">Ancienne URL ou chemin</label>
            <input id="fromPath" name="fromPath" required placeholder="/produit/ancien-slug/ ou https://esil-locations.com/…" className={cn(adminInput, "w-full font-mono")} />
            <FieldErr state={state} name="fromPath" />
          </div>
          <div>
            <label htmlFor="toPath" className="mb-1 block text-sm font-semibold">Nouvelle URL</label>
            <input id="toPath" name="toPath" required placeholder="/produit/nouveau-slug" className={cn(adminInput, "w-full font-mono")} />
            <FieldErr state={state} name="toPath" />
          </div>
          <div className="flex gap-3">
            <select name="statusCode" defaultValue="301" className={adminInput} aria-label="Type">
              <option value="301">301 permanente</option>
              <option value="302">302 temporaire</option>
            </select>
            <input name="note" placeholder="Note (facultatif)" className={cn(adminInput, "flex-1")} aria-label="Note" />
          </div>
          <SubmitButton>Ajouter</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function RedirectCsvForm() {
  return (
    <ActionForm action={importRedirectsCsvAction} resetOnSuccess className="space-y-3">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <input type="file" name="file" accept=".csv,text/csv" required aria-label="Fichier CSV" className="text-sm file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-paper" />
          <p className="text-xs text-muted">Deux colonnes : ancienne URL, nouvelle URL.</p>
          <SubmitButton variant="outline">Importer</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function DeleteRedirectButton({ id }: { id: string }) {
  return (
    <ActionForm action={deleteRedirectAction.bind(null, id)} confirm="Supprimer cette redirection ?">
      {() => <button type="submit" className="text-xs text-muted hover:text-danger">Supprimer</button>}
    </ActionForm>
  );
}

export function MappingTool() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [proposals, setProposals] = useState<RedirectProposal[] | null>(null);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const rows = proposals ?? [];
  const actionable = rows.map((p) => ({ fromPath: p.fromPath, toPath: (overrides[p.fromPath] ?? p.toPath ?? "").trim() })).filter((p) => p.toPath.startsWith("/"));
  return (
    <div className="space-y-4">
      <label htmlFor="mapping-input" className="block text-sm text-muted">
        Collez les anciennes URLs (une par ligne) ou le contenu XML du sitemap de l&apos;ancien site (ex. /product-sitemap.xml). Les correspondances sont proposées automatiquement ; vous pouvez les corriger avant de valider.
      </label>
      <textarea id="mapping-input" value={text} onChange={(e) => setText(e.target.value)} rows={6} className={cn(adminInput, "h-auto w-full py-2 font-mono text-xs")} placeholder={"https://esil-locations.com/produit/location-micro-sm58/\nhttps://esil-locations.com/categorie-produit/sonorisation/"} />
      <button
        type="button"
        disabled={pending || !text.trim()}
        onClick={() =>
          start(async () => {
            setMessage(null);
            const res = await proposeRedirectsAction(text);
            setProposals(res.proposals);
            setOverrides({});
            if (!res.ok) setMessage(res.message ?? "Erreur");
          })
        }
        className={buttonClasses("outline", "md")}
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null} Analyser
      </button>
      {proposals ? (
        <>
          <p className="text-sm">{rows.length} URL(s) · {rows.filter((r) => r.toPath).length} correspondance(s) trouvée(s) · {rows.filter((r) => !r.toPath && !r.reason.startsWith("URL identique")).length} à définir</p>
          <div className="max-h-[32rem] overflow-auto rounded-2xl border border-white/8">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-ink-2"><tr className="text-muted"><th className="p-2">Ancienne URL</th><th className="p-2">Nouvelle URL</th><th className="p-2">Méthode</th></tr></thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.fromPath} className="border-t border-white/5">
                    <td className="p-2 font-mono">{p.fromPath} {p.existing ? <Badge tone="neutral">existe</Badge> : null}</td>
                    <td className="p-2">
                      <input
                        value={overrides[p.fromPath] ?? p.toPath ?? ""}
                        onChange={(e) => setOverrides((o) => ({ ...o, [p.fromPath]: e.target.value }))}
                        placeholder="/…"
                        aria-label={`Nouvelle URL pour ${p.fromPath}`}
                        className={cn(adminInput, "h-8 w-full font-mono text-xs")}
                      />
                    </td>
                    <td className={cn("p-2", p.toPath ? "text-muted" : "text-warning")}>{p.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            disabled={pending || !actionable.length}
            className={buttonClasses("lime", "md")}
            onClick={() =>
              start(async () => {
                const res = await applyProposalsAction(actionable);
                setMessage(res.message);
                router.refresh();
              })
            }
          >
            Créer {actionable.length} redirection(s) 301
          </button>
        </>
      ) : null}
      {message ? <p role="status" className="text-sm">{message}</p> : null}
    </div>
  );
}
