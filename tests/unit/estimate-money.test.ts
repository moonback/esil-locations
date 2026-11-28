import { describe, expect, it } from "vitest";
import { computeEstimate, effectivePriceCents } from "@/lib/services/estimate";
import { centsToDecimalString, formatCents, toCents } from "@/lib/utils/money";

describe("montants en centimes", () => {
  it("convertit sans erreur d'arrondi flottant", () => {
    expect(toCents("0.1")).toBe(10);
    expect(toCents("19,99")).toBe(1999);
    expect(toCents("45")).toBe(4500);
    expect(toCents({ toString: () => "221.00" })).toBe(22100);
    expect(toCents("1.005")).toBe(101);
    expect(toCents(0.1 + 0.2)).toBe(30);
  });
  it("rejette les valeurs invalides", () => {
    expect(toCents("")).toBeNull();
    expect(toCents("-5")).toBeNull();
    expect(toCents("abc")).toBeNull();
    expect(toCents(null)).toBeNull();
    expect(toCents("99999999999")).toBeNull();
  });
  it("reformate pour Prisma Decimal et pour l'affichage", () => {
    expect(centsToDecimalString(1205)).toBe("12.05");
    expect(centsToDecimalString(7)).toBe("0.07");
    expect(formatCents(15000).replace(/\s/g, " ")).toBe("150 €");
    expect(formatCents(1250).replace(/\s/g, " ")).toBe("12,50 €");
  });
});

describe("estimation", () => {
  it("retient le tarif promo seulement s'il est inférieur", () => {
    expect(effectivePriceCents("110", "75")).toBe(7500);
    expect(effectivePriceCents("110", "120")).toBe(11000);
    expect(effectivePriceCents(null, "75")).toBeNull();
  });
  it("additionne les lignes tarifées et signale celles sur devis", () => {
    const e = computeEstimate([
      { key: "a", quantity: 2, unitCents: 7500 },
      { key: "b", quantity: 3, unitCents: 1999 },
      { key: "c", quantity: 1, unitCents: null },
    ]);
    expect(e.totalCents).toBe(2 * 7500 + 3 * 1999);
    expect(e.lines[1]?.lineCents).toBe(5997);
    expect(e.lines[2]?.lineCents).toBeNull();
    expect(e.hasUnpricedItems).toBe(true);
    expect(e.pricedCount).toBe(2);
  });
  it("gère une sélection vide", () => {
    expect(computeEstimate([])).toMatchObject({ totalCents: 0, hasUnpricedItems: false });
  });
});
