import Link from "next/link";
import { AdminHeader, EmptyRow, FilterBar, QuoteStatusBadge, Table, adminInput } from "@/components/admin/ui";
import { Pagination } from "@/components/ui/pagination";
import { QUOTE_STATUSES, QUOTE_STATUS_LABELS, type QuoteStatusKey } from "@/config/business";
import { requirePagePermission } from "@/lib/auth/guards";
import { listQuotes } from "@/lib/services/quotes";
import { formatDateTime, formatDay } from "@/lib/utils/dates";
import { formatPrice } from "@/lib/utils/money";

export const metadata = { title: "Demandes de devis" };

type SP = { q?: string; statut?: string; du?: string; au?: string; page?: string };
const isDay = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export default async function QuotesPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePagePermission("quotes:view");
  const sp = await searchParams;
  const status = QUOTE_STATUSES.includes(sp.statut as QuoteStatusKey) ? (sp.statut as QuoteStatusKey) : undefined;
  const data = await listQuotes({ q: sp.q?.slice(0, 100), status, from: isDay(sp.du), to: isDay(sp.au), page: Number(sp.page) || 1 });
  const hrefFor = (page: number) => `/admin/devis?${new URLSearchParams(Object.entries({ ...sp, page: String(page) }).filter(([, v]) => v) as [string, string][]).toString()}`;
  return (
    <>
      <AdminHeader title="Demandes de devis" description={`${data.total} demande(s)`} />
      <FilterBar>
        <input name="q" defaultValue={sp.q} placeholder="Référence, nom, e-mail, ville…" className={`${adminInput} w-64`} aria-label="Rechercher" />
        <select name="statut" defaultValue={sp.statut ?? ""} className={adminInput} aria-label="Statut">
          <option value="">Tous les statuts</option>
          {QUOTE_STATUSES.map((s) => <option key={s} value={s}>{QUOTE_STATUS_LABELS[s]}</option>)}
        </select>
        <label className="text-sm text-muted">Du <input type="date" name="du" defaultValue={sp.du} className={adminInput} /></label>
        <label className="text-sm text-muted">au <input type="date" name="au" defaultValue={sp.au} className={adminInput} /></label>
        <button type="submit" className="h-11 rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/15">Filtrer</button>
        <Link href="/admin/devis" className="h-11 content-center px-2 text-sm text-muted hover:text-paper">Réinitialiser</Link>
      </FilterBar>
      <Table>
        <thead>
          <tr><th>Référence</th><th>Client</th><th>Événement</th><th>Ville</th><th>Articles</th><th>Estimation</th><th>Statut</th><th>Reçue le</th></tr>
        </thead>
        <tbody>
          {data.items.length ? data.items.map((q) => (
            <tr key={q.id}>
              <td><Link href={`/admin/devis/${q.id}`} className="font-mono font-semibold text-lime hover:underline">{q.reference}</Link></td>
              <td>{q.firstName} {q.lastName}{q.company ? <><br /><span className="text-xs text-muted">{q.company}</span></> : null}</td>
              <td>{q.eventType}<br /><span className="text-xs text-muted">{formatDay(q.eventStartDate)}</span></td>
              <td>{q.city}</td>
              <td>{q._count.items}</td>
              <td className="whitespace-nowrap">{formatPrice(q.estimatedTotal) ?? "—"}{q.hasUnpricedItems ? <span className="text-xs text-muted"> +devis</span> : null}</td>
              <td><QuoteStatusBadge status={q.status} /></td>
              <td className="text-xs whitespace-nowrap text-muted">{formatDateTime(q.createdAt)}</td>
            </tr>
          )) : <EmptyRow colSpan={8}>Aucune demande ne correspond.</EmptyRow>}
        </tbody>
      </Table>
      <Pagination className="mt-8" page={data.page} pageCount={data.pageCount} hrefFor={hrefFor} />
    </>
  );
}
