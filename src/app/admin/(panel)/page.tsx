import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { MonthlyChart } from "@/components/admin/monthly-chart";
import { AdminHeader, Panel, QuoteStatusBadge, StatCard, Table, EmptyRow } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { getDashboardData } from "@/lib/services/dashboard";
import { formatDateTime, formatDay } from "@/lib/utils/dates";
import { formatPrice } from "@/lib/utils/money";

export const metadata = { title: "Tableau de bord" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ refus?: string }> }) {
  const user = await requirePagePermission("dashboard:view");
  const [d, pagesToReview, { refus }] = await Promise.all([
    getDashboardData(),
    prisma.page.findMany({ where: { needsReview: true }, select: { slug: true, title: true } }),
    searchParams,
  ]);
  return (
    <>
      <AdminHeader title={`Bonjour ${user.name.split(" ")[0]}`} description="Vue d'ensemble de l'activité ESIL Locations." />
      {refus ? <p role="alert" className="mb-6 rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">Vous n&apos;avez pas accès à cette section.</p> : null}
      {pagesToReview.length || d.pendingImages || d.drafts ? (
        <div className="mb-8 space-y-2">
          {pagesToReview.length ? (
            <p className="flex items-center gap-2 rounded-2xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              Pages légales à compléter et valider : {pagesToReview.map((p, i) => (
                <span key={p.slug}>{i ? ", " : ""}<Link className="underline" href={`/admin/contenus/pages/${p.slug}`}>{p.title}</Link></span>
              ))}
            </p>
          ) : null}
          {d.pendingImages ? (
            <p className="flex items-center gap-2 rounded-2xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              {d.pendingImages} image(s) importée(s) en attente de téléchargement ou en échec. <Link className="underline" href="/admin/import">Gérer les images</Link>
            </p>
          ) : null}
          {d.drafts ? (
            <p className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-paper/80">
              {d.drafts} produit(s) en brouillon à valider avant publication. <Link className="text-lime underline" href="/admin/produits?statut=DRAFT">Voir les brouillons</Link>
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Demandes en attente" value={d.pending} hint="Nouvelles + en cours" tone="lime" href="/admin/devis?statut=NEW" />
        <StatCard label="Demandes reçues" value={d.quotes} hint="Depuis l'ouverture" tone="violet" href="/admin/devis" />
        <StatCard label="Produits" value={d.products} hint={`${d.published} publiés · ${d.drafts} brouillons`} href="/admin/produits" />
        <StatCard label="Catégories" value={d.categories} hint={d.newMessages ? `${d.newMessages} message(s) non lu(s)` : undefined} href="/admin/categories" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Demandes reçues par mois" className="xl:col-span-2">
          <MonthlyChart data={d.monthly} />
        </Panel>
        <Panel title="Produits les plus demandés">
          {d.topProducts.length ? (
            <ol className="space-y-3 text-sm">
              {d.topProducts.map((p, i) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/8 text-xs font-bold">{i + 1}</span>
                  <Link href={`/admin/produits/${p.id}`} className="line-clamp-1 flex-1 hover:text-lime">{p.name}</Link>
                  <span className="text-muted tabular-nums">{p.quoteCount}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted">Aucune demande pour l&apos;instant.</p>
          )}
        </Panel>
      </div>
      <div className="mt-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-sans text-lg font-bold tracking-normal">Dernières demandes</h2>
          <Link href="/admin/devis" className="text-sm text-lime hover:underline">Tout voir</Link>
        </div>
        <Table>
          <thead>
            <tr><th>Référence</th><th>Client</th><th>Événement</th><th>Articles</th><th>Estimation</th><th>Statut</th><th>Reçue le</th></tr>
          </thead>
          <tbody>
            {d.latest.length ? d.latest.map((q) => (
              <tr key={q.id}>
                <td><Link href={`/admin/devis/${q.id}`} className="font-mono font-semibold text-lime hover:underline">{q.reference}</Link></td>
                <td>{q.firstName} {q.lastName}</td>
                <td>{q.eventType}<br /><span className="text-xs text-muted">{formatDay(q.eventStartDate)}</span></td>
                <td>{q._count.items}</td>
                <td>{formatPrice(q.estimatedTotal) ?? "—"}</td>
                <td><QuoteStatusBadge status={q.status} /></td>
                <td className="text-muted">{formatDateTime(q.createdAt)}</td>
              </tr>
            )) : <EmptyRow colSpan={7}>Aucune demande reçue.</EmptyRow>}
          </tbody>
        </Table>
      </div>
    </>
  );
}
