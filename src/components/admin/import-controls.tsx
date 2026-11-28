"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Play, Upload } from "lucide-react";
import { processImageBatchAction, retryFailedImagesAction, runImportAction, uploadImportFileAction } from "@/lib/actions/admin/import";
import { ActionForm, ActionMessage, SubmitButton } from "./form-controls";
import { buttonClasses } from "@/components/ui/button";

export function ImportUploadForm() {
  return (
    <ActionForm action={uploadImportFileAction} className="space-y-4">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <label className="flex cursor-pointer flex-col items-center gap-3 rounded-3xl border border-dashed border-white/20 p-10 text-center transition-colors hover:border-violet">
            <Upload className="size-8 text-violet-300" aria-hidden="true" />
            <span className="font-semibold">Fichier CSV d&apos;export WooCommerce</span>
            <span className="max-w-md text-sm text-muted">WordPress &gt; Produits &gt; Exporter, « Exporter toutes les colonnes » et « Tous les produits ». Export français ou anglais. 20 Mo max.</span>
            <input type="file" name="file" accept=".csv,text/csv" required className="text-sm file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-4 file:py-2 file:text-paper" />
          </label>
          <SubmitButton pendingLabel="Analyse…">Analyser le fichier</SubmitButton>
          <p className="text-xs text-muted">Rien n&apos;est importé à cette étape : vous verrez une prévisualisation complète avant de confirmer.</p>
        </>
      )}
    </ActionForm>
  );
}

/** Le formulaire d'options (GET) et le bouton d'exécution (POST) partagent les mêmes champs. */
export function RunImportButton({ jobId, formId, count }: { jobId: string; formId: string; count: number }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending || count === 0}
        className={buttonClasses("lime", "lg", "w-full")}
        onClick={async () => {
          const form = document.getElementById(formId) as HTMLFormElement | null;
          if (!form || !window.confirm(`Importer ${count} produit(s) avec les options affichées ?`)) return;
          setPending(true);
          setError(null);
          const res = await runImportAction(jobId, { ok: false, message: null }, new FormData(form));
          setPending(false);
          if (res.ok && res.redirectTo) router.push(res.redirectTo);
          else setError(res.message ?? "Erreur");
          router.refresh();
        }}
      >
        {pending ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
        {pending ? "Import en cours…" : `Lancer l'import (${count})`}
      </button>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <p className="text-xs text-muted">Pensez à cliquer d&apos;abord sur « Recalculer » si vous avez modifié des options.</p>
    </div>
  );
}

export function ImageImportRunner({ pending, failed }: { pending: number; failed: number }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<{ ok: number; failed: number; remaining: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setRunning(true);
    setError(null);
    let total = { ok: 0, failed: 0, remaining: pending };
    for (let i = 0; i < 500; i += 1) {
      const r = await processImageBatchAction(10);
      if (!r.ok) {
        setError(r.message ?? "Erreur");
        break;
      }
      total = { ok: total.ok + r.processed, failed: total.failed + r.failed, remaining: r.remaining };
      setLog(total);
      if (r.remaining === 0 || r.processed + r.failed === 0) break;
    }
    setRunning(false);
    router.refresh();
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={run} disabled={running || pending === 0} className={buttonClasses("primary", "md")}>
          {running ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {running ? "Téléchargement…" : `Télécharger les images en attente (${pending})`}
        </button>
        {failed > 0 ? (
          <ActionForm action={retryFailedImagesAction}>
            {(state) => (
              <>
                <SubmitButton variant="outline">Réessayer les {failed} échecs</SubmitButton>
                <ActionMessage state={state} />
              </>
            )}
          </ActionForm>
        ) : null}
      </div>
      {log ? <p className="text-sm" aria-live="polite">{log.ok} importée(s), {log.failed} en échec, {log.remaining} restante(s).</p> : null}
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
