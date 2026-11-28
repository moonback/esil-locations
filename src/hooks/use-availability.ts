"use client";

import { useEffect, useState } from "react";
import { checkAvailabilityAction } from "@/lib/actions/public";
import { completePeriod } from "@/lib/cart/cart";
import { useCart } from "./use-cart";

/**
 * Exemplaires disponibles sur la période du panier, par produit
 * (`null` = stock non suivi). `null` global tant qu'aucune période complète.
 */
export function useAvailability(productIds: string[]) {
  const { cart, isReady } = useCart();
  const period = completePeriod(cart.period);
  const key = isReady && period && productIds.length ? `${productIds.join(",")}|${period.start}|${period.end}` : null;
  const [result, setResult] = useState<{ key: string; data: Record<string, number | null> } | null>(null);

  useEffect(() => {
    if (!key) return;
    const [ids = "", start = "", end = ""] = key.split("|");
    let active = true;
    checkAvailabilityAction({ ids: ids.split(","), start, end })
      .then((data) => {
        if (active) setResult({ key, data });
      })
      // Échec : pas de blocage côté client, le serveur revérifie à l'envoi de la demande.
      .catch(() => {
        if (active) setResult({ key, data: {} });
      });
    return () => {
      active = false;
    };
  }, [key]);

  return { period, availability: result && result.key === key ? result.data : null };
}
