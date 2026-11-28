"use client";

import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { PRICE_UNIT_LABELS, VAT_RATE_BP, type PriceUnitKey } from "@/config/business";
import { useCart } from "@/hooks/use-cart";
import { useCartSync } from "@/hooks/use-cart-sync";
import { useAvailability } from "@/hooks/use-availability";
import { formatCents } from "@/lib/utils/money";
import { ButtonLink } from "@/components/ui/button";
import { PeriodPicker } from "./period-picker";

/** Alerte quand la quantité dépasse le stock libre sur les dates choisies. */
export function AvailabilityWarning({ quantity, available }: { quantity: number; available: number | null | undefined }) {
  if (available === null || available === undefined || quantity <= available) return null;
  return (
    <span role="status" className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-warning">
      <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
      {available === 0 ? "Indisponible sur vos dates" : `Seulement ${available} disponible(s) sur vos dates`}
    </span>
  );
}

function unitLabel(unit: string): string {
  return PRICE_UNIT_LABELS[unit as PriceUnitKey] ?? "";
}

export function RemovedNotice({ names }: { names: string[] }) {
  if (!names.length) return null;
  return (
    <div role="status" className="mb-6 flex gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
      <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
      <p>
        {names.length === 1 ? "Ce produit n'est plus disponible et a été retiré" : "Ces produits ne sont plus disponibles et ont été retirés"} de votre sélection :{" "}
        <strong>{names.join(", ")}</strong>.
      </p>
    </div>
  );
}

export function EstimateSummary({ compact = false }: { compact?: boolean }) {
  const { estimate, count } = useCart();
  return (
    <dl className="space-y-3 text-sm">
      <div className="flex justify-between gap-4">
        <dt className="text-muted">Articles</dt>
        <dd className="font-semibold">{count}</dd>
      </div>
      {estimate.days !== null ? (
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Durée</dt>
          <dd className="font-semibold" data-testid="cart-days">{estimate.days} jour{estimate.days > 1 ? "s" : ""}</dd>
        </div>
      ) : null}
      {estimate.pricedCount > 0 ? (
        <>
          <div className="flex items-baseline justify-between gap-4 border-t border-white/8 pt-3">
            <dt className="font-semibold">Estimation TTC</dt>
            <dd className="font-display text-3xl font-extrabold" data-testid="cart-estimate">{formatCents(estimate.totalCents)}</dd>
          </div>
          <div className="flex justify-between gap-4 text-xs text-muted">
            <dt>dont TVA ({VAT_RATE_BP / 100} %)</dt>
            <dd data-testid="cart-vat">{formatCents(estimate.vatCents)}</dd>
          </div>
        </>
      ) : null}
      {estimate.depositCents > 0 ? (
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Caution (non encaissée)</dt>
          <dd className="font-semibold" data-testid="cart-deposit">{formatCents(estimate.depositCents)}</dd>
        </div>
      ) : null}
      {estimate.hasUnpricedItems ? (
        <p className="text-xs text-muted">
          {estimate.unpricedCount} article{estimate.unpricedCount > 1 ? "s" : ""} « sur devis » non inclus dans l&apos;estimation.
        </p>
      ) : null}
      {!compact ? (
        <p className="text-xs leading-relaxed text-muted">
          Estimation calculée à partir des tarifs indicatifs et de la durée choisie, hors livraison et installation. Votre sélection n&apos;est pas une réservation : la disponibilité et le prix définitif sont confirmés dans notre devis.
        </p>
      ) : null}
    </dl>
  );
}

export function CartView() {
  const { items, isReady, dispatch, estimate } = useCart();
  const lineCents = new Map(estimate.lines.map((l) => [l.key, l.lineCents]));
  const { removed } = useCartSync();
  const { availability } = useAvailability(items.map((i) => i.productId));

  if (!isReady) {
    return <div className="h-64 animate-pulse rounded-3xl bg-ink-2" aria-busy="true" aria-label="Chargement de la sélection" />;
  }

  if (!items.length) {
    return (
      <div>
        <RemovedNotice names={removed} />
        <div className="grid place-items-center rounded-3xl border border-dashed border-white/15 px-6 py-24 text-center">
          <ShoppingBag className="size-12 text-muted" aria-hidden="true" />
          <h2 className="mt-6 text-3xl font-extrabold">Votre sélection est vide</h2>
          <p className="mt-3 max-w-md text-muted">Parcourez le catalogue et ajoutez les équipements qui vous intéressent pour préparer votre demande de devis.</p>
          <ButtonLink href="/catalogue" variant="lime" size="lg" className="mt-8">
            Explorer le catalogue
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <RemovedNotice names={removed} />
        <ul className="divide-y divide-white/8 rounded-3xl border border-white/8 bg-ink-2" data-testid="cart-lines">
          {items.map((item) => (
            <li key={item.productId} className="flex gap-4 p-4 sm:gap-6 sm:p-6">
              <Link href={`/produit/${item.slug}`} className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-surface sm:size-28">
                {item.imageUrl ? (
                  <Image src={item.imageUrl} alt="" fill sizes="112px" className="object-cover" />
                ) : (
                  <span className="grid size-full place-items-center bg-[radial-gradient(circle_at_30%_20%,rgb(99_91_255/0.4),transparent_60%)]">
                    <ShoppingBag className="size-6 text-paper/50" aria-hidden="true" />
                  </span>
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/produit/${item.slug}`} className="line-clamp-2 font-bold hover:text-lime">
                    {item.name}
                  </Link>
                  <p className="mt-1 text-sm text-muted">
                    {item.unitCents === null ? "Tarif sur devis" : `${formatCents(item.unitCents)} ${unitLabel(item.priceUnit)}`}
                  </p>
                  <AvailabilityWarning quantity={item.quantity} available={availability?.[item.productId]} />
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="flex h-11 items-center rounded-full border border-white/12">
                    <button type="button" onClick={() => dispatch({ type: "setQuantity", productId: item.productId, quantity: item.quantity - 1 })} disabled={item.quantity <= 1} className="grid size-11 place-items-center disabled:opacity-30" aria-label={`Diminuer la quantité de ${item.name}`}>
                      <Minus className="size-4" />
                    </button>
                    <label className="sr-only" htmlFor={`qty-${item.productId}`}>Quantité pour {item.name}</label>
                    <input
                      id={`qty-${item.productId}`}
                      inputMode="numeric"
                      value={item.quantity}
                      onChange={(e) => dispatch({ type: "setQuantity", productId: item.productId, quantity: Number(e.target.value.replace(/\D/g, "")) || 1 })}
                      className="w-10 bg-transparent text-center font-bold outline-none"
                    />
                    <button type="button" onClick={() => dispatch({ type: "setQuantity", productId: item.productId, quantity: item.quantity + 1 })} disabled={item.maxQuantity !== null && item.quantity >= item.maxQuantity} className="grid size-11 place-items-center disabled:opacity-30" aria-label={`Augmenter la quantité de ${item.name}`}>
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <p className="w-24 text-right font-display text-lg font-bold">{item.unitCents === null ? "—" : formatCents(lineCents.get(item.productId) ?? 0)}</p>
                  <button type="button" onClick={() => dispatch({ type: "remove", productId: item.productId })} className="grid size-11 place-items-center rounded-full text-muted transition-colors hover:bg-danger/15 hover:text-danger" aria-label={`Retirer ${item.name}`}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap justify-between gap-3">
          <ButtonLink href="/catalogue" variant="ghost">← Continuer ma sélection</ButtonLink>
          <button type="button" onClick={() => window.confirm("Vider toute la sélection ?") && dispatch({ type: "clear" })} className="text-sm font-semibold text-muted hover:text-danger">
            Vider la sélection
          </button>
        </div>
      </div>
      <aside className="lg:col-span-4">
        <div className="sticky top-24 rounded-3xl border border-white/10 bg-ink-2 p-6">
          <h2 className="mb-5 font-sans text-lg font-bold tracking-normal">Récapitulatif</h2>
          <div className="mb-5 border-b border-white/8 pb-5">
            <PeriodPicker idPrefix="cart-period" />
          </div>
          <EstimateSummary />
          <ButtonLink href="/devis" variant="lime" size="lg" className="mt-6 w-full">
            Demander mon devis <ArrowRight className="size-5" aria-hidden="true" />
          </ButtonLink>
        </div>
      </aside>
    </div>
  );
}
