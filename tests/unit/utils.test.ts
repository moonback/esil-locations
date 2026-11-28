import { describe, expect, it } from "vitest";
import { pageWindow } from "@/components/ui/pagination";
import { catalogHref, parseCatalogParams } from "@/lib/catalog-params";
import { normalizePath } from "@/lib/services/redirects";
import { generateQuoteReference } from "@/lib/services/quotes";
import { lastTwelveMonths } from "@/lib/services/dashboard";
import { buildCategoryTree, collectDescendantIds } from "@/lib/services/categories";
import { htmlToPlainText, maskEmail, normalizeSearch, slugify, truncate } from "@/lib/utils/text";
import { parseDay, todayInParis } from "@/lib/utils/dates";

describe("texte", () => {
  it("génère des slugs compatibles WordPress", () => {
    expect(slugify("Location Pack Lumière Économique : kit éclairage & fumée")).toBe("location-pack-lumiere-economique-kit-eclairage-et-fumee");
    expect(slugify("Jeux et bornes d'arcade")).toBe("jeux-et-bornes-darcade");
    expect(slugify("   ")).toBe("");
  });
  it("normalise la recherche sans accents", () => {
    expect(normalizeSearch("  Éclairage   LED—Lyre ")).toBe("eclairage led lyre");
  });
  it("tronque proprement et convertit le HTML en texte", () => {
    expect(truncate("un deux trois quatre cinq", 14)).toBe("un deux trois…");
    expect(htmlToPlainText("<p>A&amp;B</p><p>C</p>")).toBe("A&B\nC");
  });
  it("masque les e-mails dans les journaux", () => {
    expect(maskEmail("camille@example.com")).toBe("c***@example.com");
  });
});

describe("dates", () => {
  it("manipule les jours sans décalage de fuseau", () => {
    expect(parseDay("2027-06-12").toISOString()).toBe("2027-06-12T00:00:00.000Z");
    expect(todayInParis(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
  it("liste les 12 derniers mois", () => {
    const m = lastTwelveMonths(new Date("2026-03-15T12:00:00Z"));
    expect(m).toHaveLength(12);
    expect(m[0]?.key).toBe("2025-04");
    expect(m[11]?.key).toBe("2026-03");
  });
});

describe("catalogue", () => {
  it("lit les paramètres de façon défensive", () => {
    expect(parseCatalogParams({ q: "  micro ", tri: "prix-asc", page: "3", prix_min: "50", prix_max: "10", dispo: "1" })).toEqual({ q: "micro", sort: "prix-asc", page: 3, minPrice: 10, maxPrice: 50, onlyAvailable: true });
    expect(parseCatalogParams({ tri: "DROP TABLE", page: "-1", prix_min: "abc" })).toEqual({ q: undefined, sort: "popularite", page: 1, minPrice: undefined, maxPrice: undefined, onlyAvailable: false });
  });
  it("construit des URL propres", () => {
    expect(catalogHref("/catalogue", { q: "son", page: 2, sort: "popularite" })).toBe("/catalogue?q=son&page=2");
    expect(catalogHref("/catalogue/eclairage", { page: 1 })).toBe("/catalogue/eclairage");
  });
  it("calcule la fenêtre de pagination", () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(6, 12)).toEqual([1, "…", 5, 6, 7, "…", 12]);
  });
  it("construit l'arbre des catégories et cumule les produits", () => {
    const flat = [
      { id: "a", name: "Son", slug: "son", description: null, parentId: null, position: 0, isVisible: true, productCount: 1 },
      { id: "b", name: "Micro", slug: "micro", description: null, parentId: "a", position: 0, isVisible: true, productCount: 2 },
      { id: "c", name: "HF", slug: "hf", description: null, parentId: "b", position: 0, isVisible: true, productCount: 3 },
    ];
    const tree = buildCategoryTree(flat);
    expect(tree[0]?.productCount).toBe(6);
    expect(collectDescendantIds(flat, "a").sort()).toEqual(["a", "b", "c"]);
  });
});

describe("divers", () => {
  it("génère des références de devis lisibles", () => {
    const ref = generateQuoteReference(new Date("2026-11-28T10:00:00Z"));
    expect(ref).toMatch(/^ESIL-2611-[23456789A-HJKMNP-Z]{6}$/);
  });
  it("normalise les chemins pour les redirections", () => {
    expect(normalizePath("/Boutique/")).toBe("/boutique");
    expect(normalizePath("/produit/%C3%A9clairage/")).toBe("/produit/éclairage");
    expect(normalizePath("/")).toBe("/");
  });
});
