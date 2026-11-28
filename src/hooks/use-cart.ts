"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { computeEstimate } from "@/lib/services/estimate";
import { CART_STORAGE_KEY, EMPTY_CART, cartCount, completePeriod, cartReducer, parseStoredCart, type CartAction, type CartState } from "@/lib/cart/cart";

/**
 * Store externe minimal : source de vérité unique, persistée en localStorage,
 * synchronisée entre onglets (événement « storage »).
 */
let state: CartState = EMPTY_CART;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    state = parseStoredCart(window.localStorage.getItem(CART_STORAGE_KEY));
  } catch {
    state = EMPTY_CART;
  }
}

function persist() {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // stockage indisponible (navigation privée stricte) : le panier reste en mémoire
  }
}

export function dispatchCart(action: CartAction) {
  hydrate();
  const next = cartReducer(state, action);
  if (next === state) return;
  state = next;
  persist();
  emit();
}

function subscribe(listener: () => void) {
  hydrate();
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== CART_STORAGE_KEY) return;
    state = parseStoredCart(e.newValue);
    emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getSnapshot = () => {
  hydrate();
  return state;
};
const getServerSnapshot = () => EMPTY_CART;
const getHydrated = () => true;
const getServerHydrated = () => false;

export function useCart() {
  const cart = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isReady = useSyncExternalStore(subscribe, getHydrated, getServerHydrated);
  const estimate = useMemo(
    () =>
      computeEstimate(
        cart.items.map((i) => ({ key: i.productId, quantity: i.quantity, unitCents: i.unitCents, priceUnit: i.priceUnit, depositCents: i.depositCents })),
        completePeriod(cart.period),
      ),
    [cart.items, cart.period],
  );
  const dispatch = useCallback((action: CartAction) => dispatchCart(action), []);
  return { cart, items: cart.items, count: cartCount(cart), lineCount: cart.items.length, estimate, isReady, dispatch };
}
