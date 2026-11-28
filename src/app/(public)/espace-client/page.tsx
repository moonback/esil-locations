import { type Metadata } from "next";
import { LogOut } from "lucide-react";
import { QUOTE_STATUS_LABELS } from "@/config/business";
import { PageIntro } from "@/components/catalog/catalog-view";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { ButtonLink } from "@/components/ui/button";
import { CustomerLoginForm } from "@/components/customer/customer-login-form";
import { signOutCustomerAction } from "@/lib/actions/customer";
import { getCurrentCustomer } from "@/lib/auth/customer";
import { listCustomerQuotes } from "@/lib/services/customers";
import { buildMetadata } from "@/lib/seo/metadata";
import { formatDate, formatDay } from "@/lib/utils/dates";
import { formatPrice } from "@/lib/utils/money";

export const metadata: Metadata = buildMetadata({ title: "Mon espace client", path: "/espace-client", noindex: true });

const STATUS_TONES: Record<keyof typeof QUOTE_STATUS_LABELS, BadgeTone> = {
  NEW: "violet",
  IN_PROGRESS: "warning",
  QUOTE_SENT: "lime",
  ACCEPTED: "success",
  REJECTED: "danger",
  CLOSED: "neutral",
};

type Props = { searchParams: Promise<{ lien?: string | string[] }> };

export default async function CustomerAreaPage({ searchParams }: Props) {
  const customer = await getCurrentCustomer();
  const invalidLink = (await searchParams).lien === "invalide";
  const quotes = customer ? await listCustomerQuotes(customer.email) : [];

  return (
    <>
      <PageIntro eyebrow="Espace client" title="Mon espace" description={customer ? `Connecté avec ${customer.email}` : "Suivez vos demandes de devis et leur statut."}>
        <Breadcrumbs items={[{ name: "Mon espace", href: "/espace-client" }]} />
      </PageIntro>
      <div className="container-x pb-12">
        {!customer ? (
          <div className="max-w-xl">
            {invalidLink ? (
              <p role="alert" className="mb-6 rounded-2xl border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
                Ce lien de connexion n&apos;est plus valide (déjà utilisé ou expiré). Demandez-en un nouveau.
              </p>
            ) : null}
            <CustomerLoginForm />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-extrabold">Mes demandes de devis ({quotes.length})</h2>
              <form action={signOutCustomerAction}>
                <button type="submit" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-danger">
                  <LogOut className="size-4" aria-hidden="true" /> Se déconnecter
                </button>
              </form>
            </div>
            {quotes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-white/15 px-6 py-16 text-center">
                <p className="text-muted">Aucune demande de devis n&apos;est associée à cette adresse.</p>
                <ButtonLink href="/catalogue" variant="lime" className="mt-6">Explorer le catalogue</ButtonLink>
              </div>
            ) : (
              <ul className="space-y-4" data-testid="customer-quotes">
                {quotes.map((q) => (
                  <li key={q.id} className="rounded-3xl border border-white/8 bg-ink-2 p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-lg font-bold">{q.reference}</p>
                        <p className="text-sm text-muted">Envoyée le {formatDate(q.createdAt)} · {q.eventType}</p>
                      </div>
                      <Badge tone={STATUS_TONES[q.status]}>{QUOTE_STATUS_LABELS[q.status]}</Badge>
                    </div>
                    <p className="mt-4 text-sm">Du <strong>{formatDay(q.eventStartDate)}</strong> au <strong>{formatDay(q.eventEndDate)}</strong></p>
                    <ul className="mt-3 space-y-1 text-sm text-paper/80">
                      {q.items.map((i) => (
                        <li key={i.id}><span className="font-bold text-lime">{i.quantity}×</span> {i.productName}</li>
                      ))}
                    </ul>
                    <p className="mt-4 border-t border-white/8 pt-4 text-sm">
                      Estimation TTC : <strong>{formatPrice(q.estimatedTotal) ?? "—"}</strong>
                      {q.hasUnpricedItems ? <span className="text-muted"> + articles sur devis</span> : null}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </>
  );
}
