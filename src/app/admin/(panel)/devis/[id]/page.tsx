import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, Phone } from "lucide-react";
import { ActionButton } from "@/components/admin/misc-actions";
import { QuoteAssignForm, QuoteNoteForm, QuoteStatusForm } from "@/components/admin/quote-forms";
import { AdminHeader, Panel, QuoteStatusBadge, Table } from "@/components/admin/ui";
import { PRICE_UNIT_LABELS, QUOTE_STATUS_LABELS } from "@/config/business";
import { deleteQuoteAction } from "@/lib/actions/admin/quotes";
import { requirePagePermission } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import { getQuoteDetail } from "@/lib/services/quotes";
import { formatDateTime, formatDay } from "@/lib/utils/dates";
import { formatPrice } from "@/lib/utils/money";

export const metadata = { title: "Demande de devis" };

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePagePermission("quotes:view");
  const { id } = await params;
  const q = await getQuoteDetail(id);
  if (!q) notFound();
  const users = await prisma.user.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const canUpdate = can(user.role, "quotes:update");
  const days = Math.round((q.eventEndDate.getTime() - q.eventStartDate.getTime()) / 86_400_000) + 1;
  return (
    <>
      <AdminHeader
        title={q.reference}
        back={{ href: "/admin/devis", label: "Demandes" }}
        description={<span className="flex flex-wrap items-center gap-2"><QuoteStatusBadge status={q.status} /> reçue le {formatDateTime(q.createdAt)}</span>}
        actions={can(user.role, "quotes:delete") ? <ActionButton action={deleteQuoteAction.bind(null, q.id)} label="Supprimer" variant="danger" confirm="Supprimer définitivement cette demande et son historique ?" /> : null}
      />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="grid gap-6 md:grid-cols-2">
            <Panel title="Client">
              <p className="text-lg font-bold">{q.firstName} {q.lastName}</p>
              {q.company ? <p className="text-muted">{q.company}</p> : null}
              <p className="mt-3 flex items-center gap-2 text-sm"><Mail className="size-4 text-muted" aria-hidden="true" /><a className="text-lime hover:underline" href={`mailto:${q.email}?subject=${encodeURIComponent(`Votre demande ${q.reference}`)}`}>{q.email}</a></p>
              <p className="mt-1 flex items-center gap-2 text-sm"><Phone className="size-4 text-muted" aria-hidden="true" /><a className="hover:underline" href={`tel:${q.phone.replace(/[^\d+]/g, "")}`}>{q.phone}</a></p>
              <p className="mt-3 text-xs text-muted">Consentement RGPD : {formatDateTime(q.consentAt)}</p>
            </Panel>
            <Panel title="Événement">
              <p className="font-bold">{q.eventType}</p>
              <p className="text-sm">Du <strong>{formatDay(q.eventStartDate)}</strong> au <strong>{formatDay(q.eventEndDate)}</strong> ({days} jour{days > 1 ? "s" : ""})</p>
              <p className="mt-3 text-sm">{q.deliveryAddress}<br />{q.postalCode} {q.city}</p>
            </Panel>
          </div>
          <Panel title={`Produits demandés (${q.items.length})`}>
            <Table>
              <thead><tr><th>Produit</th><th>Qté</th><th>Tarif unitaire</th><th>Total ligne</th></tr></thead>
              <tbody>
                {q.items.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {i.product ? <Link href={`/admin/produits/${i.product.id}`} className="font-semibold hover:text-lime">{i.productName}</Link> : <span className="font-semibold">{i.productName} <span className="text-xs text-muted">(supprimé)</span></span>}
                      {i.productRef ? <p className="text-xs text-muted">Réf. {i.productRef}</p> : null}
                    </td>
                    <td>{i.quantity}</td>
                    <td className="whitespace-nowrap">{formatPrice(i.unitPrice) ? `${formatPrice(i.unitPrice)} ${i.priceUnit ? PRICE_UNIT_LABELS[i.priceUnit] : ""}${i.rentalUnits && i.rentalUnits > 1 ? ` × ${i.rentalUnits}` : ""}` : <span className="text-muted">sur devis</span>}</td>
                    <td className="whitespace-nowrap font-semibold">{formatPrice(i.lineTotal) ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <p className="mt-4 text-right text-sm">Estimation TTC (tarifs et durée au moment de la demande) : <strong className="text-lg">{formatPrice(q.estimatedTotal) ?? "0 €"}</strong>{q.hasUnpricedItems ? <span className="text-muted"> + articles sur devis</span> : null}</p>
          </Panel>
          {q.comments || q.additionalInfo ? (
            <Panel title="Message du client">
              {q.comments ? <><p className="text-xs font-bold text-muted uppercase">Commentaires</p><p className="mb-4 whitespace-pre-line">{q.comments}</p></> : null}
              {q.additionalInfo ? <><p className="text-xs font-bold text-muted uppercase">Informations complémentaires</p><p className="whitespace-pre-line">{q.additionalInfo}</p></> : null}
            </Panel>
          ) : null}
          <Panel title="Notes internes">
            {canUpdate ? <QuoteNoteForm quoteId={q.id} /> : null}
            <ul className="mt-5 space-y-3">
              {q.notes.map((n) => (
                <li key={n.id} className="rounded-2xl border border-white/8 p-4">
                  <p className="text-xs text-muted">{n.author?.name ?? "Utilisateur supprimé"} · {formatDateTime(n.createdAt)}</p>
                  <p className="mt-1 text-sm whitespace-pre-line">{n.body}</p>
                </li>
              ))}
              {!q.notes.length ? <li className="text-sm text-muted">Aucune note.</li> : null}
            </ul>
          </Panel>
        </div>
        <div className="space-y-6">
          {canUpdate ? (
            <Panel title="Statut">
              <QuoteStatusForm quoteId={q.id} status={q.status} />
              <p className="mt-4 text-xs text-muted">Rappel : seul un devis accepté par le client vaut engagement.</p>
            </Panel>
          ) : null}
          {canUpdate ? (
            <Panel title="Responsable">
              <QuoteAssignForm quoteId={q.id} assigneeId={q.assigneeId} users={users} />
            </Panel>
          ) : null}
          <Panel title="Historique">
            <ol className="relative space-y-4 border-l border-white/10 pl-5">
              {q.statusHistory.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full bg-violet" aria-hidden="true" />
                  <p className="text-sm font-semibold">{h.fromStatus ? `${QUOTE_STATUS_LABELS[h.fromStatus]} → ` : ""}{QUOTE_STATUS_LABELS[h.toStatus]}</p>
                  <p className="text-xs text-muted">{formatDateTime(h.createdAt)} · {h.user?.name ?? "Système"}{h.notified ? " · client notifié" : ""}</p>
                  {h.comment ? <p className="mt-1 text-sm whitespace-pre-line text-paper/80">{h.comment}</p> : null}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
