import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { autoParagraphs, convertWooContent, detectBoilerplate, detectPriceNote, rewriteLegacyLinks, stripShortcodes } from "@/lib/services/import/content";
import { detectDelimiter, normalizeHeader, parseCsv } from "@/lib/services/import/csv";
import { importOptionsToQuery, parseImportOptions } from "@/lib/services/import/options";
import { DEFAULT_IMPORT_OPTIONS, TARGET_NEW_ROOT, buildImportPlan, primaryCategoryPath, type ImportContext } from "@/lib/services/import/plan";
import { mapColumns, parseCategoryPaths, parseWooPrice, splitEscapedList, toWooRow, unescapeWooText, type WooRow } from "@/lib/services/import/woocommerce";

const fixture = readFileSync(path.join(__dirname, "../fixtures/woocommerce-sample.csv"), "utf8");

function rowsFromFixture(): WooRow[] {
  const parsed = parseCsv(fixture);
  const mapping = mapColumns(parsed.headers);
  return parsed.rows.map((r, i) => toWooRow(r, mapping, i + 2));
}

const context: ImportContext = {
  categories: [
    { id: "son", name: "Sonorisation", slug: "sonorisation", legacyPath: null, parentId: null },
    { id: "lum", name: "Éclairage", slug: "eclairage", legacyPath: null, parentId: null },
    { id: "jeux", name: "Jeux et bornes d'arcade", slug: "jeux-et-bornes-darcade", legacyPath: null, parentId: null },
    { id: "pack", name: "Packs et formules", slug: "packs-et-formules", legacyPath: null, parentId: null },
    { id: "autres", name: "Autres équipements", slug: "autres-equipements", legacyPath: null, parentId: null },
  ],
  products: [],
};

describe("lecture CSV WooCommerce", () => {
  it("détecte la virgule malgré le CSS inline (« ; ») des descriptions", () => {
    expect(detectDelimiter('ID,Nom,"Description"\n1,"a","<p style=""a:b; c:d"">x</p>"')).toBe(",");
    expect(detectDelimiter("ID;Nom;Prix\n1;a;2")).toBe(";");
  });
  it("normalise les en-têtes (BOM, espaces insécables, apostrophes)", () => {
    expect(normalizeHeader("﻿En stock ?")).toBe("en stock ?");
    expect(normalizeHeader("Classe d’expédition")).toBe("classe d'expédition");
  });
  it("lit l'extrait réel : 10 lignes, colonnes reconnues", () => {
    const parsed = parseCsv(fixture);
    expect(parsed.rows).toHaveLength(10);
    const mapping = mapColumns(parsed.headers);
    expect(mapping.missingRequired).toEqual([]);
    expect(mapping.mapped.inStock).toBeDefined();
    expect(mapping.mapped.regularPrice).toBe("tarif régulier");
  });
  it("reconnaît un export en anglais", () => {
    const m = mapColumns(["ID", "Type", "SKU", "Name", "Published", "Regular price", "Sale price", "Categories", "Images", "Upsells", "Cross-sells"]);
    expect(m.missingRequired).toEqual([]);
    expect(m.mapped.sku).toBe("SKU");
  });
  it("signale les colonnes obligatoires manquantes", () => {
    expect(mapColumns(["Titre", "Prix"]).missingRequired).toEqual(["id", "name"]);
  });
});

describe("conversion des champs", () => {
  it("découpe les listes en respectant les virgules échappées", () => {
    expect(splitEscapedList("Vidéo Projecteur\\, Tv & Mur de LED, Sonorisation")).toEqual(["Vidéo Projecteur, Tv & Mur de LED", "Sonorisation"]);
  });
  it("construit les chemins de catégories sans doublon", () => {
    expect(parseCategoryPaths("Sonorisation > Micro > Micro HF, Sonorisation, Sonorisation")).toEqual([["Sonorisation", "Micro", "Micro HF"], ["Sonorisation"]]);
    expect(parseCategoryPaths("Jeux de Lumière > Machine à effet (fumée\\, bulles\\, etc...) > Machine à Fumée")).toEqual([["Jeux de Lumière", "Machine à effet (fumée, bulles, etc...)", "Machine à Fumée"]]);
  });
  it("choisit la catégorie la plus précise en ignorant « Non classé »", () => {
    expect(primaryCategoryPath([["Non classé"], ["Jeux de Lumière"], ["Jeux de Lumière", "Lyres", "Wash"]])).toEqual(["Jeux de Lumière", "Lyres", "Wash"]);
    expect(primaryCategoryPath([["Non classé"]])).toEqual(["Non classé"]);
  });
  it("lit les prix sans les inventer", () => {
    expect(parseWooPrice("45")).toBe("45.00");
    expect(parseWooPrice("12,5")).toBe("12.50");
    expect(parseWooPrice("0")).toBeNull();
    expect(parseWooPrice("")).toBeNull();
    expect(parseWooPrice("sur devis")).toBeNull();
  });
  it("restaure les retours à la ligne échappés (« \\r\\n » littéral)", () => {
    expect(unescapeWooText("a\r\\nb\\n\\nc")).toBe("a\nb\n\nc");
  });
  it("convertit le contenu : shortcodes, paragraphes, liens internes, assainissement", () => {
    expect(stripShortcodes("[embed]https://youtu.be/x[/embed][av_textblock]Texte[/av_textblock]")).toBe('<a href="https://youtu.be/x">https://youtu.be/x</a>Texte');
    expect(autoParagraphs("Ligne 1\nLigne 2\n\n<ul><li>x</li></ul>")).toBe("<p>Ligne 1<br>Ligne 2</p>\n<ul><li>x</li></ul>");
    expect(rewriteLegacyLinks('<a href="https://www.esil-location.com/type-materiel/sonorisation/">s</a> <a href="https://esil-games.fr/x">g</a>')).toBe(
      '<a href="/type-materiel/sonorisation/">s</a> <a href="https://esil-games.fr/x">g</a>',
    );
    const html = convertWooContent('<p style="color:red">Bonjour</p>\n<script>alert(1)</script>\nSuite');
    expect(html).not.toMatch(/style|script/);
    expect(html).toContain("Bonjour");
  });
  it("détecte la mention de tarif HT et les blocs répétés", () => {
    expect(detectPriceNote("<strong>2)</strong> Le tarif est HT et ne comprend pas")).toBe("Tarif HT");
    expect(detectPriceNote("Tarif TTC")).toBeNull();
    const texts = Array.from({ length: 10 }, (_, i) => `Produit ${i}\nAppelez le 01 02 03 04 05 pour un devis`);
    expect(detectBoilerplate(texts, 0.2, 5)[0]?.count).toBe(10);
  });
});

describe("prévisualisation de l'import (données réelles)", () => {
  const rows = rowsFromFixture();

  it("prévoit les créations et ignore variations et brouillons automatiques", () => {
    const plan = buildImportPlan(rows, context, DEFAULT_IMPORT_OPTIONS);
    const byId = new Map(plan.rows.map((r) => [r.legacyId, r]));
    expect(byId.get("857")?.action).toBe("skip");
    expect(byId.get("857")?.reasons[0]).toMatch(/Variation/);
    expect(byId.get("5637")?.action).toBe("skip");
    expect(plan.summary.create).toBe(8);
    expect(plan.rows.every((r) => r.status === "DRAFT")).toBe(true);
  });

  it("conserve les tarifs et ignore les promos incohérentes", () => {
    const plan = buildImportPlan(rows, context, DEFAULT_IMPORT_OPTIONS);
    const pack = plan.rows.find((r) => r.legacyId === "457");
    expect(pack).toMatchObject({ regularPrice: "221.00", salePrice: "99.00" });
    const noPrice = plan.rows.find((r) => r.legacyId === "4726");
    expect(noPrice?.regularPrice).toBeNull();
    expect(noPrice?.warnings.join(" ")).toMatch(/sur devis/);
  });

  it("rattache les catégories WooCommerce aux catégories ESIL", () => {
    const plan = buildImportPlan(rows, context, DEFAULT_IMPORT_OPTIONS);
    const micro = plan.rows.find((r) => r.legacyId === "178");
    expect(micro?.category).toMatchObject({ rootId: "son", chain: ["Micro", "Micro filaire"] });
    const video = plan.rows.find((r) => r.legacyId === "241");
    expect(video?.category).toMatchObject({ rootId: "autres", chain: ["Vidéo Projecteur, Tv & Mur de LED"] });
    const arcade = plan.rows.find((r) => r.legacyId === "5280");
    expect(arcade?.category).toMatchObject({ rootId: "jeux", chain: ["Borne d'Arcade"] });
  });

  it("permet de créer une catégorie principale à la place", () => {
    const plan = buildImportPlan(rows, context, { ...DEFAULT_IMPORT_OPTIONS, categoryTargets: { "Vidéo Projecteur, Tv & Mur de LED": TARGET_NEW_ROOT } });
    expect(plan.rows.find((r) => r.legacyId === "241")?.category).toMatchObject({ rootId: null, chain: ["Vidéo Projecteur, Tv & Mur de LED"] });
  });

  it("publie uniquement ce qui était public si demandé", () => {
    const plan = buildImportPlan(rows, context, { ...DEFAULT_IMPORT_OPTIONS, statusMode: "keep" });
    expect(plan.rows.find((r) => r.legacyId === "178")?.status).toBe("PUBLISHED");
    expect(plan.rows.find((r) => r.legacyId === "78")?.status).toBe("DRAFT"); // privé (-1)
  });

  it("détecte les doublons déjà importés", () => {
    const withExisting = { ...context, products: [{ id: "p1", legacyId: "178", reference: null, name: "Autre nom" }, { id: "p2", legacyId: null, reference: null, name: rows[2]?.name ?? "" }] };
    const skip = buildImportPlan(rows, withExisting, DEFAULT_IMPORT_OPTIONS);
    expect(skip.rows.find((r) => r.legacyId === "178")).toMatchObject({ action: "skip", existingId: "p1" });
    expect(skip.rows.find((r) => r.legacyId === "189")?.warnings.join(" ")).toMatch(/Doublon potentiel/);
    const update = buildImportPlan(rows, withExisting, { ...DEFAULT_IMPORT_OPTIONS, duplicateMode: "update" });
    expect(update.rows.find((r) => r.legacyId === "178")?.action).toBe("update");
  });

  it("signale un ID présent deux fois dans le fichier", () => {
    const first = rows[0] as WooRow;
    const plan = buildImportPlan([first, { ...first, line: 99 }], context, DEFAULT_IMPORT_OPTIONS);
    expect(plan.rows[1]?.action).toBe("error");
  });

  it("lit les produits associés (suggérés + ventes croisées)", () => {
    expect(rows.find((r) => r.legacyId === "189")?.relatedLegacyIds).toEqual(["178", "181", "183", "185", "187"]);
  });
});

describe("options d'import (URL)", () => {
  it("fait l'aller-retour URL ↔ options et ignore les valeurs inconnues", () => {
    const opts = { ...DEFAULT_IMPORT_OPTIONS, statusMode: "keep" as const, priceUnit: "PER_WEEKEND" as const, removeBoilerplate: ["abc"], categoryTargets: { "Tv & Mur": "cat1" } };
    const back = parseImportOptions(Object.fromEntries([...new URLSearchParams(importOptionsToQuery(opts)).keys()].map((k) => [k, new URLSearchParams(importOptionsToQuery(opts)).getAll(k)])));
    expect(back).toEqual(opts);
    expect(parseImportOptions({ unite: "GRATUIT", statut: "x", cible: "a::<script>" })).toMatchObject({ priceUnit: "FLAT", statusMode: "draft", categoryTargets: {} });
  });
});
