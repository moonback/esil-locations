"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { CART_MAX_QUANTITY } from "@/config/business";
import { useCart } from "@/hooks/use-cart";
import { useAvailability } from "@/hooks/use-availability";
import { formatDay, parseDay } from "@/lib/utils/dates";
import { PeriodPicker } from "./period-picker";
import { clampQuantity } from "@/lib/cart/cart";
import { cn } from "@/lib/utils/cn";

export type AddableProduct = {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  priceCents: number | null;
  priceUnit: string;
  stockQuantity: number | null;
  isAvailable: boolean;
};

function useAdd(product: AddableProduct) {
  const { dispatch, items } = useCart();
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const inCart = items.find((i) => i.productId === product.id)?.quantity ?? 0;
  const add = (quantity: number) => {
    dispatch({
      type: "add",
      quantity,
      item: {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        imageUrl: product.imageUrl,
        unitCents: product.priceCents,
        priceUnit: product.priceUnit,
        maxQuantity: product.stockQuantity,
      },
    });
    setAdded(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  };
  return { add, added, inCart };
}

/** Bouton compact (cartes produits). */
export function QuickAddButton({ product, className }: { product: AddableProduct; className?: string }) {
  const { add, added, inCart } = useAdd(product);
  if (!product.isAvailable) {
    return <span className={cn("inline-flex h-10 items-center rounded-full border border-white/10 px-4 text-sm font-semibold text-muted", className)}>Indisponible</span>;
  }
  return (
    <button
      type="button"
      onClick={() => add(1)}
      className={cn(
        "relative z-10 inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition-all duration-300 active:scale-95",
        added ? "bg-lime text-ink" : "bg-white/8 text-paper hover:bg-violet hover:text-white",
        className,
      )}
      aria-label={`Ajouter ${product.name} à ma sélection`}
    >
      {added ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
      {added ? "Ajouté" : inCart ? `Sélection (${inCart})` : "Ajouter"}
    </button>
  );
}

/** Sélecteur de quantité + ajout (fiche produit). */
export function AddToCartPanel({ product }: { product: AddableProduct }) {
  const { add, added, inCart } = useAdd(product);
  const { period, availability } = useAvailability([product.id]);
  const available = availability?.[product.id];
  const soldOut = available === 0;
  const max = Math.max(1, Math.min(CART_MAX_QUANTITY, product.stockQuantity ?? CART_MAX_QUANTITY, available ?? CART_MAX_QUANTITY));
  const [qty, setQty] = useState(1);
  if (!product.isAvailable) {
    return (
      <div className="rounded-2xl border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
        Ce produit est temporairement indisponible. Contactez-nous pour connaître une alternative.
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <PeriodPicker idPrefix="product-period" />
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex h-14 items-center rounded-full border border-white/12 bg-ink-2">
          <button type="button" className="grid size-14 place-items-center rounded-full transition-colors hover:text-lime disabled:opacity-40" onClick={() => setQty((q) => clampQuantity(q - 1, max))} disabled={qty <= 1} aria-label="Diminuer la quantité">
            <Minus className="size-4" />
          </button>
          <label htmlFor="qty" className="sr-only">Quantité souhaitée</label>
          <input
            id="qty"
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(clampQuantity(Number(e.target.value.replace(/\D/g, "")) || 1, max))}
            className="w-14 bg-transparent text-center text-lg font-bold outline-none"
          />
          <button type="button" className="grid size-14 place-items-center rounded-full transition-colors hover:text-lime disabled:opacity-40" onClick={() => setQty((q) => clampQuantity(q + 1, max))} disabled={qty >= max} aria-label="Augmenter la quantité">
            <Plus className="size-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            add(Math.min(qty, max));
            setQty(1);
          }}
          disabled={soldOut}
          className={cn(
            "disabled:cursor-not-allowed disabled:opacity-50",
            "inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-full px-7 text-base font-bold transition-all duration-300 active:scale-[0.98]",
            added ? "bg-lime text-ink" : "bg-violet text-white shadow-glow hover:bg-violet-600",
          )}
        >
          {added ? <Check className="size-5" aria-hidden="true" /> : <ShoppingBag className="size-5" aria-hidden="true" />}
          {added ? "Ajouté à votre sélection" : "Ajouter à ma sélection"}
        </button>
      </div>
      <p className="text-sm text-muted" aria-live="polite">
        {inCart > 0 ? `${inCart} dans votre sélection. ` : ""}
        {product.stockQuantity === null
          ? ""
          : !period
            ? "Choisissez vos dates pour vérifier la disponibilité."
            : availability === null
              ? "Vérification de la disponibilité…"
              : available === undefined
                ? "La disponibilité sera confirmée avec votre devis."
              : soldOut
                ? `Indisponible du ${formatDay(parseDay(period.start))} au ${formatDay(parseDay(period.end))}.`
                : `${available} exemplaire(s) disponible(s) du ${formatDay(parseDay(period.start))} au ${formatDay(parseDay(period.end))}.`}
      </p>
    </div>
  );
}
