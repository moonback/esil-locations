"use client";

import { useEffect, useRef, useState } from "react";
import { refreshCartAction } from "@/lib/actions/public";
import { useCart } from "./use-cart";

/**
 * Au chargement, relit en base les produits de la sélection : tarifs, limites
 * et disponibilité à jour ; les produits retirés ou indisponibles sont écartés.
 */
export function useCartSync() {
  const { items, isReady, dispatch } = useCart();
  const [removed, setRemoved] = useState<string[]>([]);
  const [synced, setSynced] = useState(false);
  const done = useRef(false);
  useEffect(() => {
    if (!isReady || done.current) return;
    done.current = true;
    if (!items.length) {
      setSynced(true);
      return;
    }
    const names = new Map(items.map((i) => [i.productId, i.name]));
    refreshCartAction(items.map((i) => i.productId))
      .then((res) => {
        const unavailable = res.items.filter((i) => !i.isAvailable).map((i) => i.productId);
        const removeIds = [...res.missing, ...unavailable];
        dispatch({
          type: "sync",
          updates: res.items.filter((i) => i.isAvailable).map(({ isAvailable: _a, ...rest }) => rest),
          removeIds,
        });
        setRemoved(removeIds.map((id) => names.get(id) ?? "Un produit"));
      })
      .catch(() => undefined)
      .finally(() => setSynced(true));
  }, [isReady, items, dispatch]);
  return { removed, synced };
}
