import { describe, expect, it } from "vitest";
import { computeEstimate, effectivePriceCents, includedVatCents, rentalDays, rentalUnits } from "@/lib/services/estimate";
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
    expect(computeEstimate([])).toMatchObject({ totalCents: 0, vatCents: 0, depositCents: 0, days: null, hasUnpricedItems: false });
  });
});

describe("durée de location", () => {
  it("compte les jours bornes incluses", () => {
    expect(rentalDays({ start: "2027-06-12", end: "2027-06-12" })).toBe(1);
    expect(rentalDays({ start: "2027-06-12", end: "2027-06-13" })).toBe(2);
    expect(rentalDays({ start: "2027-03-27", end: "2027-03-29" })).toBe(3); // changement d'heure
    expect(rentalDays({ start: "2027-06-13", end: "2027-06-12" })).toBeNull();
    expect(rentalDays({ start: "", end: "" })).toBeNull();
  });
  it("convertit la durée en unités selon l'unité de prix", () => {
    expect([1, 2, 7].map((d) => rentalUnits("PER_DAY", d))).toEqual([1, 2, 7]);
    expect([1, 7, 8, 15].map((d) => rentalUnits("PER_WEEK", d))).toEqual([1, 1, 2, 3]);
    expect([1, 3, 4].map((d) => rentalUnits("PER_WEEKEND", d))).toEqual([1, 1, 2]);
    expect(rentalUnits("PER_EVENT", 5)).toBe(1);
    expect(rentalUnits("FLAT", 5)).toBe(1);
    expect(rentalUnits("PER_DAY", null)).toBe(1);
  });
  it("applique la durée, la TVA incluse et la caution", () => {
    const e = computeEstimate(
      [
        { key: "a", quantity: 2, unitCents: 4000, priceUnit: "PER_DAY", depositCents: 50000 },
        { key: "b", quantity: 1, unitCents: 9999, priceUnit: "FLAT" },
        { key: "c", quantity: 3, unitCents: null, priceUnit: "PER_DAY", depositCents: 1000 },
      ],
      { start: "2027-06-12", end: "2027-06-14" },
    );
    expect(e.days).toBe(3);
    expect(e.lines[0]).toMatchObject({ units: 3, lineCents: 24000 });
    expect(e.lines[1]).toMatchObject({ units: 1, lineCents: 9999 });
    expect(e.totalCents).toBe(33999);
    expect(e.vatCents).toBe(5667); // 33999 × 20 / 120 = 5666,5 → arrondi au centime
    expect(e.depositCents).toBe(2 * 50000 + 3 * 1000);
  });
  it("arrondit la TVA incluse au centime", () => {
    expect(includedVatCents(12000)).toBe(2000);
    expect(includedVatCents(1)).toBe(0);
    expect(includedVatCents(3)).toBe(1);
    expect(includedVatCents(1055, 550)).toBe(55);
  });
});
