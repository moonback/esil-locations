import Link from "next/link";
import { ImageImportRunner, ImportUploadForm } from "@/components/admin/import-controls";
import { AdminHeader, EmptyRow, Panel, Table } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { requirePagePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { allowedImportHosts } from "@/lib/services/media";
import { formatDateTime } from "@/lib/utils/dates";

export const metadata = { title: "Import WooCommerce" };

export default async function ImportPage() {
  await requirePagePermission("import:run");
  const [jobs, pending, failed, ready, failures] = await Promise.all([
    prisma.importJob.findMany({ orderBy: { createdAt: "desc" }, take: 20, include: { user: { select: { name: true } } } }),
    prisma.productImage.count({ where: { status: "PENDING" } }),
    prisma.productImage.count({ where: { status: "FAILED" } }),
    prisma.productImage.count({ where: { status: "READY", sourceUrl: { not: null } } }),
    prisma.productImage.findMany({ where: { status: "FAILED" }, take: 5, select: { sourceUrl: true, error: true } }),
  ]);
  return (
    <>
      <AdminHeader title="Import WooCommerce" description="Reprise du catalogue de l'ancien site : produits, catégories, tarifs, descriptions, photos et produits associés." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="1. Importer un export CSV">
          <ImportUploadForm />
        </Panel>
        <Panel title="2. Photos des produits importés">
          <p className="mb-4 text-sm text-muted">
            Les images référencées dans le CSV sont téléchargées depuis l&apos;ancien site ({allowedImportHosts().join(", ") || "aucun hôte autorisé"}), vérifiées, converties en WebP et stockées localement.
            Assurez-vous qu&apos;ESIL dispose des droits d&apos;utilisation de ces photos (photos fabricants notamment).
          </p>
          <div className="mb-4 flex flex-wrap gap-2 text-sm">
            <Badge tone="warning">{pending} en attente</Badge>
            <Badge tone="danger">{failed} en échec</Badge>
            <Badge tone="success">{ready} importées</Badge>
          </div>
          <ImageImportRunner pending={pending} failed={failed} />
          {failures.length ? (
            <ul className="mt-4 space-y-1 text-xs text-muted">
              {failures.map((f, i) => <li key={i} className="truncate">✕ {f.sourceUrl} — {f.error}</li>)}
            </ul>
          ) : null}
          <p className="mt-4 text-xs text-muted">Pour un gros volume : <code className="rounded bg-white/8 px-1">npm run import:images</code> sur le serveur.</p>
        </Panel>
      </div>
      <h2 className="mt-10 mb-4 font-sans text-lg font-bold tracking-normal">Historique des imports</h2>
      <Table>
        <thead><tr><th>Date</th><th>Fichier</th><th>Par</th><th>Lignes</th><th>Résultat</th><th>Statut</th></tr></thead>
        <tbody>
          {jobs.length ? jobs.map((j) => (
            <tr key={j.id}>
              <td className="text-xs whitespace-nowrap text-muted">{formatDateTime(j.createdAt)}</td>
              <td><Link href={`/admin/import/${j.id}`} className="font-semibold hover:text-lime">{j.fileName}</Link></td>
              <td>{j.user?.name ?? "CLI"}</td>
              <td>{j.totalRows}</td>
              <td className="text-xs">{j.status === "COMPLETED" ? `${j.createdCount} créés · ${j.updatedCount} mis à jour · ${j.skippedCount} ignorés · ${j.errorCount} erreurs` : "—"}</td>
              <td><Badge tone={j.status === "COMPLETED" ? "success" : j.status === "FAILED" ? "danger" : "warning"}>{j.status === "PREVIEW" ? "Prévisualisation" : j.status === "COMPLETED" ? "Terminé" : "Échec"}</Badge></td>
            </tr>
          )) : <EmptyRow colSpan={6}>Aucun import.</EmptyRow>}
        </tbody>
      </Table>
    </>
  );
}
