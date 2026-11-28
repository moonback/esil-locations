import { z } from "zod";
import { CART_MAX_LINES, CART_MAX_QUANTITY } from "@/config/business";

/**
 * Panier de sélection (demande de devis). Les tarifs stockés ici ne servent qu'à
 * l'affichage : ils sont rafraîchis depuis le serveur et recalculés lors de l'envoi.
 */
export const cartItemSchema = z.object({
  productId: z.string().min(1).max(40),
  slug: z.string().max(120),
  name: z.string().max(240),
  // Seuls les médias servis par le site sont acceptés (valeur relue depuis le navigateur).
  imageUrl: z
    .string()
    .max(500)
    .nullable()
    .transform((v) => (v && /^\/media\/[a-z0-9/._-]+$/i.test(v) ? v : null)),
  unitCents: z.number().int().nonnegative().nullable(),
  priceUnit: z.string().max(20),
  // Optionnel : les paniers enregistrés avant l'ajout de la caution restent valides.
  depositCents: z.number().int().nonnegative().nullable().optional(),
  maxQuantity: z.number().int().positive().nullable(),
  quantity: z.number().int().min(1).max(CART_MAX_QUANTITY),
  addedAt: z.number().int(),
});

export type CartItem = z.infer<typeof cartItemSchema>;
/** Dates de location choisies (YYYY-MM-DD, vides tant que non saisies), partagées par tout le panier. */
export type CartPeriod = { start: string; end: string };
export type CartState = { version: 1; items: CartItem[]; period?: CartPeriod };

const dayOrEmpty = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/);
export const cartPeriodSchema = z.object({ start: dayOrEmpty, end: dayOrEmpty });

/** Période exploitable : deux dates, fin ≥ début. */
export function completePeriod(period: CartPeriod | undefined): CartPeriod | null {
  return period && period.start && period.end && period.end >= period.start ? period : null;
}

export const EMPTY_CART: CartState = { version: 1, items: [] };
export const CART_STORAGE_KEY = "esil-selection-v1";

export function clampQuantity(quantity: number, max: number | null): number {
  const limit = Math.min(CART_MAX_QUANTITY, max ?? CART_MAX_QUANTITY);
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(limit, Math.max(1, Math.trunc(quantity)));
}

export type CartAction =
  | { type: "add"; item: Omit<CartItem, "quantity" | "addedAt">; quantity: number; now?: number }
  | { type: "setQuantity"; productId: string; quantity: number }
  | { type: "remove"; productId: string }
  | { type: "clear" }
  | { type: "setPeriod"; period: CartPeriod }
  | { type: "sync"; updates: { productId: string; name: string; slug: string; imageUrl: string | null; unitCents: number | null; priceUnit: string; depositCents: number | null; maxQuantity: number | null }[]; removeIds: string[] };

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "add": {
      const existing = state.items.find((i) => i.productId === action.item.productId);
      if (existing) {
        return {
          ...state,
          items: state.items.map((i) =>
            i.productId === action.item.productId ? { ...i, ...action.item, quantity: clampQuantity(i.quantity + action.quantity, action.item.maxQuantity) } : i,
          ),
        };
      }
      if (state.items.length >= CART_MAX_LINES) return state;
      return {
        ...state,
        items: [...state.items, { ...action.item, quantity: clampQuantity(action.quantity, action.item.maxQuantity), addedAt: action.now ?? Date.now() }],
      };
    }
    case "setQuantity":
      return {
        ...state,
        items: state.items.map((i) => (i.productId === action.productId ? { ...i, quantity: clampQuantity(action.quantity, i.maxQuantity) } : i)),
      };
    case "remove":
      return { ...state, items: state.items.filter((i) => i.productId !== action.productId) };
    case "clear":
      return EMPTY_CART;
    case "setPeriod": {
      const parsed = cartPeriodSchema.safeParse(action.period);
      if (!parsed.success || (state.period?.start === parsed.data.start && state.period?.end === parsed.data.end)) return state;
      return { ...state, period: parsed.data };
    }
    case "sync": {
      const byId = new Map(action.updates.map((u) => [u.productId, u]));
      const remove = new Set(action.removeIds);
      return {
        ...state,
        items: state.items
          .filter((i) => !remove.has(i.productId))
          .map((i) => {
            const u = byId.get(i.productId);
            return u ? { ...i, ...u, quantity: clampQuantity(i.quantity, u.maxQuantity) } : i;
          }),
      };
    }
    default:
      return state;
  }
}

/** Lecture tolérante du stockage local : toute donnée invalide est écartée. */
export function parseStoredCart(raw: string | null): CartState {
  if (!raw) return EMPTY_CART;
  try {
    const data: unknown = JSON.parse(raw);
    const parsed = z.object({ version: z.literal(1), items: z.array(z.unknown()), period: z.unknown().optional() }).safeParse(data);
    if (!parsed.success) return EMPTY_CART;
    const items = parsed.data.items
      .map((i) => cartItemSchema.safeParse(i))
      .filter((r) => r.success)
      .map((r) => r.data)
      .slice(0, CART_MAX_LINES);
    const unique = [...new Map(items.map((i) => [i.productId, i])).values()];
    const period = cartPeriodSchema.safeParse(parsed.data.period);
    return period.success ? { version: 1, items: unique, period: period.data } : { version: 1, items: unique };
  } catch {
    return EMPTY_CART;
  }
}

export function cartCount(state: CartState): number {
  return state.items.reduce((s, i) => s + i.quantity, 0);
}
