import Link from "next/link";
import { notFound } from "next/navigation";
import { RunImportButton } from "@/components/admin/import-controls";
import { AdminHeader, Panel, StatCard, Table, adminInput } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { PRICE_UNIT_LABELS, PRICE_UNITS } from "@/config/business";
import { requirePagePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { categoryOptions } from "@/lib/admin-options";
import { previewImport } from "@/lib/services/import/execute";
import { parseImportOptions } from "@/lib/services/import/options";
import { TARGET_NEW_ROOT, type PlannedRow } from "@/lib/services/import/plan";
import { formatDateTime } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/cn";

export const metadata = { title: "Prévisualisation de l'import" };

type SP = Record<string, string | string[] | undefined>;
const ACTION_LABEL: Record<string, string> = { create: "Création", update: "Mise à jour", skip: "Ignoré", error: "Erreur" };
const ACTION_TONE = { create: "success", update: "violet", skip: "neutral", error: "danger" } as const;

type ReportRow = { line: number; legacyId: string; name: string; action: keyof typeof ACTION_TONE; productId?: string; messages: string[] };

export default async function ImportJobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await requirePagePermission("import:run");
  const { id } = await params;
  const sp = await searchParams;
  const job = await prisma.importJob.findUnique({ where: { id } });
  if (!job) notFound();

  if (job.status === "COMPLETED") {
    const report = (job.report ?? { rows: [] }) as { rows: ReportRow[]; relations?: number; categoriesCreated?: number };
    const filter = typeof sp.vue === "string" ? sp.vue : "problemes";
    const rows = report.rows.filter((r) => (filter === "tout" ? true : r.action === "error" || r.action === "skip" || r.messages.length > 0));
    return (
      <>
        <AdminHeader title="Rapport d'import" back={{ href: "/admin/import", label: "Import" }} description={`${job.fileName} · terminé le ${job.completedAt ? formatDateTime(job.completedAt) : "—"}`} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Créés" value={job.createdCount} tone="lime" href="/admin/produits?statut=DRAFT" />
          <StatCard label="Mis à jour" value={job.updatedCount} />
          <StatCard label="Ignorés" value={job.skippedCount} />
          <StatCard label="Erreurs" value={job.errorCount} />
          <StatCard label="Associations" value={report.relations ?? 0} hint={`${report.categoriesCreated ?? 0} catégorie(s) traitée(s)`} />
        </div>
        <div className="my-6 flex flex-wrap gap-3 text-sm">
          <Link href="/admin/import" className="rounded-full bg-violet px-4 py-2 font-semibold text-white">Télécharger les photos →</Link>
          <Link href="/admin/produits?statut=DRAFT" className="rounded-full border border-white/15 px-4 py-2 font-semibold">Relire les brouillons</Link>
          <Link href={`/admin/import/${job.id}?vue=${filter === "tout" ? "problemes" : "tout"}`} className="ml-auto text-muted hover:text-paper">{filter === "tout" ? "Afficher les avertissements seulement" : "Afficher toutes les lignes"}</Link>
        </div>
        <Table>
          <thead><tr><th>Ligne</th><th>ID WC</th><th>Produit</th><th>Résultat</th><th>Messages</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.line}-${r.legacyId}`}>
                <td className="text-muted">{r.line}</td>
                <td className="font-mono text-xs">{r.legacyId}</td>
                <td>{r.productId ? <Link className="hover:text-lime" href={`/admin/produits/${r.productId}`}>{r.name}</Link> : r.name}</td>
                <td><Badge tone={ACTION_TONE[r.action] ?? "neutral"}>{ACTION_LABEL[r.action] ?? r.action}</Badge></td>
                <td className="text-xs text-muted">{r.messages.join(" · ")}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </>
    );
  }

  const options = parseImportOptions(sp);
  const [{ analyzed, plan }, cats] = await Promise.all([previewImport(job.id, options), categoryOptions()]);
  const rootCats = cats.filter((c) => !c.label.startsWith("— "));
  const view = typeof sp.vue === "string" ? sp.vue : "attention";
  const shown: PlannedRow[] = plan.rows.filter((r) => (view === "tout" ? true : view === "ignores" ? r.action === "skip" || r.action === "error" : r.action === "error" || r.action === "skip" || r.warnings.length > 0)).slice(0, 400);
  const formId = "import-options";

  return (
    <>
      <AdminHeader title="Prévisualisation de l'import" back={{ href: "/admin/import", label: "Import" }} description={`${job.fileName} · ${analyzed.rows.length} lignes · séparateur « ${analyzed.delimiter} » · ${analyzed.mapping.unknown.length} colonne(s) non utilisée(s)`} />
      {analyzed.parseErrors.length ? (
        <p className="mb-6 rounded-2xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning">{analyzed.parseErrors.length} anomalie(s) de format : {analyzed.parseErrors.slice(0, 3).map((e) => `ligne ${e.row} (${e.message})`).join(", ")}</p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="À créer" value={plan.summary.create} tone="lime" />
        <StatCard label="À mettre à jour" value={plan.summary.update} />
        <StatCard label="Ignorés" value={plan.summary.skip} />
        <StatCard label="Erreurs" value={plan.summary.error} />
        <StatCard label="Photos référencées" value={plan.summary.images} hint={`${plan.summary.priced} produit(s) avec tarif · ${plan.summary.withWarnings} avec avertissement`} />
      </div>

      <form id={formId} method="get" className="mt-6 grid gap-6 xl:grid-cols-3">
        <input type="hidden" name="configure" value="1" />
        <div className="space-y-6 xl:col-span-2">
          <Panel title="Correspondance des catégories">
            <p className="mb-4 text-sm text-muted">Chaque catégorie principale WooCommerce est rattachée à une catégorie ESIL. Ses sous-catégories sont recréées en dessous (option ci-contre), ce qui préserve les pages déjà référencées.</p>
            <ul className="divide-y divide-white/8">
              {plan.topLevelCategories.map((t) => (
                <li key={t.name} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <span className="text-sm"><strong>{t.name}</strong> <span className="text-muted">({t.productCount})</span></span>
                  <select name="cible" defaultValue={`${t.name}::${t.targetId}`} className={cn(adminInput, "w-64")} aria-label={`Destination de ${t.name}`}>
                    {rootCats.map((c) => <option key={c.id} value={`${t.name}::${c.id}`}>→ {c.label}</option>)}
                    <option value={`${t.name}::${TARGET_NEW_ROOT}`}>→ Créer comme catégorie principale</option>
                  </select>
                </li>
              ))}
            </ul>
          </Panel>
          {plan.boilerplate.length ? (
            <Panel title="Blocs de texte répétés détectés">
              <p className="mb-4 text-sm text-muted">Ces lignes apparaissent à l&apos;identique dans de nombreuses descriptions (coordonnées, slogans, conditions…). Cochez celles à retirer des fiches. Attention : certaines contiennent des conditions commerciales utiles.</p>
              <ul className="space-y-2">
                {plan.boilerplate.map((b) => (
                  <li key={b.key}>
                    <label className="flex gap-3 text-sm">
                      <input type="checkbox" name="bp" value={b.key} defaultChecked={options.removeBoilerplate.includes(b.key)} className="mt-1 size-4 shrink-0 accent-lime" />
                      <span><span className="text-muted">[{b.count}×]</span> {b.sample}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
        <div className="space-y-6">
          <Panel title="Options">
            <div className="space-y-4 text-sm">
              <fieldset className="space-y-2">
                <legend className="mb-1 font-semibold">Statut des produits</legend>
                <label className="flex gap-2"><input type="radio" name="statut" value="draft" defaultChecked={options.statusMode === "draft"} className="accent-lime" /> Tout en brouillon (recommandé : validation avant publication)</label>
                <label className="flex gap-2"><input type="radio" name="statut" value="keep" defaultChecked={options.statusMode === "keep"} className="accent-lime" /> Publier ceux qui étaient publics</label>
              </fieldset>
              <fieldset className="space-y-2">
                <legend className="mb-1 font-semibold">Produits déjà importés</legend>
                <label className="flex gap-2"><input type="radio" name="doublons" value="skip" defaultChecked={options.duplicateMode === "skip"} className="accent-lime" /> Ignorer (ne rien écraser)</label>
                <label className="flex gap-2"><input type="radio" name="doublons" value="update" defaultChecked={options.duplicateMode === "update"} className="accent-lime" /> Mettre à jour depuis le CSV</label>
              </fieldset>
              <div>
                <label htmlFor="unite" className="mb-1 block font-semibold">Unité des tarifs</label>
                <select id="unite" name="unite" defaultValue={options.priceUnit} className={cn(adminInput, "w-full")}>
                  {PRICE_UNITS.map((u) => <option key={u} value={u}>{PRICE_UNIT_LABELS[u]}</option>)}
                </select>
                <p className="mt-1 text-xs text-muted">Le CSV ne précise pas l&apos;unité : choisissez celle pratiquée par ESIL (modifiable ensuite par produit).</p>
              </div>
              <label className="flex gap-2"><input type="checkbox" name="souscat" value="1" defaultChecked={options.keepSubcategories} className="accent-lime" /> Recréer les sous-catégories</label>
              <label className="flex gap-2"><input type="checkbox" name="images" value="1" defaultChecked={options.importImages} className="accent-lime" /> Référencer les photos (téléchargées ensuite)</label>
              <label className="flex gap-2"><input type="checkbox" name="ref" value="1" defaultChecked={options.generateReference} className="accent-lime" /> Générer une référence « WC-ID » quand l&apos;UGS est vide</label>
              <button type="submit" className="h-11 w-full rounded-xl bg-white/10 font-semibold hover:bg-white/15">Recalculer la prévisualisation</button>
            </div>
          </Panel>
          <RunImportButton jobId={job.id} formId={formId} count={plan.summary.create + plan.summary.update} />
        </div>
      </form>

      <div className="mt-10 mb-4 flex flex-wrap items-center gap-2 text-sm">
        <h2 className="mr-auto font-sans text-lg font-bold tracking-normal">Détail des lignes</h2>
        {[["attention", "À vérifier"], ["ignores", "Ignorées / erreurs"], ["tout", "Toutes"]].map(([k, l]) => {
          const q = new URLSearchParams(Object.entries(sp).flatMap(([key, v]) => (key === "vue" ? [] : (Array.isArray(v) ? v : v ? [v] : []).map((x) => [key, x] as [string, string]))));
          q.set("vue", k as string);
          return <Link key={k} href={`/admin/import/${job.id}?${q.toString()}`} className={cn("rounded-full px-3 py-1.5", view === k ? "bg-violet text-white" : "border border-white/12")}>{l}</Link>;
        })}
      </div>
      <Table>
        <thead><tr><th>Ligne</th><th>ID</th><th>Produit</th><th>Action</th><th>Catégorie</th><th>Tarif</th><th>Photos</th><th>Remarques</th></tr></thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.line}>
              <td className="text-muted">{r.line}</td>
              <td className="font-mono text-xs">{r.legacyId}</td>
              <td className="max-w-xs"><span className="line-clamp-2">{r.name}</span><span className="text-xs text-muted">{r.legacyStatus}</span></td>
              <td><Badge tone={ACTION_TONE[r.action]}>{ACTION_LABEL[r.action]}</Badge></td>
              <td className="text-xs">{r.category ? [r.category.rootName ?? "(nouvelle)", ...r.category.chain].join(" › ") : "—"}</td>
              <td className="text-xs whitespace-nowrap">{r.regularPrice ? `${r.regularPrice} €${r.salePrice ? ` → ${r.salePrice} €` : ""}` : "—"}</td>
              <td>{r.imageCount}</td>
              <td className="text-xs text-muted">{[...r.reasons, ...r.warnings].join(" · ")}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
