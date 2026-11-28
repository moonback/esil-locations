import { describe, expect, it } from "vitest";
import { CART_MAX_LINES } from "@/config/business";
import { EMPTY_CART, cartCount, cartReducer, clampQuantity, completePeriod, parseStoredCart, type CartState } from "@/lib/cart/cart";

const item = (id: string, max: number | null = null) => ({ productId: id, slug: id, name: `Produit ${id}`, imageUrl: null, unitCents: 1000, priceUnit: "FLAT", maxQuantity: max });

describe("panier de sélection", () => {
  it("ajoute un produit puis cumule les quantités", () => {
    let s = cartReducer(EMPTY_CART, { type: "add", item: item("a"), quantity: 2, now: 1 });
    s = cartReducer(s, { type: "add", item: item("a"), quantity: 3, now: 2 });
    expect(s.items).toHaveLength(1);
    expect(s.items[0]?.quantity).toBe(5);
    expect(cartCount(s)).toBe(5);
  });
  it("ajoute plusieurs produits, modifie et supprime", () => {
    let s = cartReducer(EMPTY_CART, { type: "add", item: item("a"), quantity: 1 });
    s = cartReducer(s, { type: "add", item: item("b"), quantity: 1 });
    s = cartReducer(s, { type: "setQuantity", productId: "b", quantity: 4 });
    expect(s.items.map((i) => i.quantity)).toEqual([1, 4]);
    s = cartReducer(s, { type: "remove", productId: "a" });
    expect(s.items.map((i) => i.productId)).toEqual(["b"]);
    expect(cartReducer(s, { type: "clear" }).items).toHaveLength(0);
  });
  it("respecte la quantité maximale et le minimum de 1", () => {
    let s = cartReducer(EMPTY_CART, { type: "add", item: item("a", 3), quantity: 10 });
    expect(s.items[0]?.quantity).toBe(3);
    s = cartReducer(s, { type: "setQuantity", productId: "a", quantity: -4 });
    expect(s.items[0]?.quantity).toBe(1);
    expect(clampQuantity(Number.NaN, null)).toBe(1);
  });
  it("limite le nombre de lignes", () => {
    let s: CartState = EMPTY_CART;
    for (let i = 0; i < CART_MAX_LINES + 5; i += 1) s = cartReducer(s, { type: "add", item: item(`p${i}`), quantity: 1 });
    expect(s.items).toHaveLength(CART_MAX_LINES);
  });
  it("synchronise avec les données serveur et retire les produits disparus", () => {
    let s = cartReducer(EMPTY_CART, { type: "add", item: item("a"), quantity: 5 });
    s = cartReducer(s, { type: "add", item: item("b"), quantity: 1 });
    s = cartReducer(s, { type: "sync", updates: [{ productId: "a", name: "Nouveau nom", slug: "a", imageUrl: null, unitCents: 2500, priceUnit: "PER_DAY", depositCents: 15000, maxQuantity: 2 }], removeIds: ["b"] });
    expect(s.items).toEqual([expect.objectContaining({ productId: "a", name: "Nouveau nom", unitCents: 2500, depositCents: 15000, quantity: 2 })]);
  });
  it("neutralise une URL d'image externe injectée dans le stockage", () => {
    const stored = JSON.stringify({ version: 1, items: [{ ...item("a"), imageUrl: "https://evil.example/x.png", quantity: 1, addedAt: 1 }] });
    expect(parseStoredCart(stored).items[0]?.imageUrl).toBeNull();
    const ok = JSON.stringify({ version: 1, items: [{ ...item("a"), imageUrl: "/media/products/2026/11/abc.webp", quantity: 1, addedAt: 1 }] });
    expect(parseStoredCart(ok).items[0]?.imageUrl).toBe("/media/products/2026/11/abc.webp");
  });
  it("relit le stockage local de façon défensive", () => {
    expect(parseStoredCart(null)).toEqual(EMPTY_CART);
    expect(parseStoredCart("{pas du json")).toEqual(EMPTY_CART);
    expect(parseStoredCart(JSON.stringify({ version: 2, items: [] }))).toEqual(EMPTY_CART);
    const stored = JSON.stringify({ version: 1, items: [{ ...item("a"), quantity: 2, addedAt: 1 }, { productId: "<script>", quantity: "x" }, { ...item("a"), quantity: 3, addedAt: 2 }] });
    const parsed = parseStoredCart(stored);
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0]?.quantity).toBe(3);
  });
  it("mémorise les dates de location et les relit depuis le stockage", () => {
    let s = cartReducer(EMPTY_CART, { type: "setPeriod", period: { start: "2027-06-12", end: "" } });
    expect(completePeriod(s.period)).toBeNull();
    s = cartReducer(s, { type: "setPeriod", period: { start: "2027-06-12", end: "2027-06-14" } });
    expect(completePeriod(s.period)).toEqual({ start: "2027-06-12", end: "2027-06-14" });
    expect(completePeriod({ start: "2027-06-14", end: "2027-06-12" })).toBeNull();
    expect(cartReducer(s, { type: "setPeriod", period: { start: "12/06/2027", end: "" } })).toBe(s);
    expect(parseStoredCart(JSON.stringify(s)).period).toEqual(s.period);
    expect(parseStoredCart(JSON.stringify({ ...s, period: { start: "x", end: 1 } })).period).toBeUndefined();
  });
});
