import { type PriceUnitKey } from "@/config/business";
import { normalizeSearch } from "@/lib/utils/text";
import { detectBoilerplate, type BoilerplateCandidate } from "./content";
import { describeLegacyStatus, wasPublicOnLegacySite, type WooRow } from "./woocommerce";

export const TARGET_NEW_ROOT = "__root__";

export type ImportOptions = {
  /** draft : tout en brouillon (recommandé) ; keep : publié si public sur l'ancien site */
  statusMode: "draft" | "keep";
  /** skip : un produit déjà importé (même ID WooCommerce) est ignoré ; update : il est mis à jour */
  duplicateMode: "skip" | "update";
  priceUnit: PriceUnitKey;
  keepSubcategories: boolean;
  generateReference: boolean;
  importImages: boolean;
  /** Clés des blocs répétés à retirer des descriptions */
  removeBoilerplate: string[];
  /** Catégorie principale WooCommerce → id de catégorie cible (ou TARGET_NEW_ROOT) */
  categoryTargets: Record<string, string>;
};

export const DEFAULT_IMPORT_OPTIONS: ImportOptions = {
  statusMode: "draft",
  duplicateMode: "skip",
  priceUnit: "FLAT",
  keepSubcategories: true,
  generateReference: false,
  importImages: true,
  removeBoilerplate: [],
  categoryTargets: {},
};

export type ExistingCategory = { id: string; name: string; slug: string; legacyPath: string | null; parentId: string | null };
export type ExistingProduct = { id: string; legacyId: string | null; reference: string | null; name: string };
export type ImportContext = { categories: ExistingCategory[]; products: ExistingProduct[] };

export type PlannedAction = "create" | "update" | "skip" | "error";

export type PlannedRow = {
  line: number;
  legacyId: string;
  name: string;
  action: PlannedAction;
  reasons: string[];
  warnings: string[];
  existingId: string | null;
  /** Catégorie cible : racine + chaîne de sous-catégories (noms WooCommerce) */
  category: { rootId: string | null; rootName: string | null; chain: string[]; legacyPath: string } | null;
  regularPrice: string | null;
  salePrice: string | null;
  imageCount: number;
  status: "DRAFT" | "PUBLISHED";
  legacyStatus: string;
};

export type TopLevelCategory = { name: string; productCount: number; targetId: string; suggested: boolean };

export type ImportPlan = {
  rows: PlannedRow[];
  topLevelCategories: TopLevelCategory[];
  boilerplate: BoilerplateCandidate[];
  summary: { total: number; create: number; update: number; skip: number; error: number; withWarnings: number; images: number; priced: number };
};

/**
 * Règles de correspondance par défaut entre catégories principales WooCommerce
 * et catégories ESIL (identifiées par leur slug). `rename` : simple renommage,
 * la catégorie WooCommerce n'est pas recréée comme sous-catégorie.
 */
const DEFAULT_RULES: { match: RegExp; slug: string; rename: boolean }[] = [
  { match: /^sonorisation|^sono\b|^son\b/, slug: "sonorisation", rename: true },
  { match: /^jeux de lumiere|^eclairage|^lumiere/, slug: "eclairage", rename: true },
  { match: /^games?$|^jeux video|^arcade|^borne/, slug: "jeux-et-bornes-darcade", rename: true },
  { match: /^jeux geants?/, slug: "jeux-geants", rename: true },
  { match: /^decoration/, slug: "decoration-evenementielle", rename: true },
  { match: /^pack|^formule/, slug: "packs-et-formules", rename: true },
  { match: /^non classe$|^uncategorized$/, slug: "autres-equipements", rename: true },
];
const FALLBACK_SLUG = "autres-equipements";

function isUncategorized(name: string): boolean {
  return /^(non classe|uncategorized)$/.test(normalizeSearch(name));
}

function suggestTarget(name: string, categories: ExistingCategory[]): { id: string; rename: boolean } | null {
  const key = normalizeSearch(name);
  const roots = categories.filter((c) => !c.parentId);
  const exact = roots.find((c) => normalizeSearch(c.name) === key);
  if (exact) return { id: exact.id, rename: true };
  for (const rule of DEFAULT_RULES) {
    if (rule.match.test(key)) {
      const target = roots.find((c) => c.slug === rule.slug);
      if (target) return { id: target.id, rename: rule.rename };
    }
  }
  const fallback = roots.find((c) => c.slug === FALLBACK_SLUG);
  return fallback ? { id: fallback.id, rename: false } : null;
}

/** Chemin principal d'un produit : le plus profond, en ignorant « Non classé » s'il y a mieux. */
export function primaryCategoryPath(paths: string[][]): string[] | null {
  const meaningful = paths.filter((p) => p[0] && !isUncategorized(p[0]));
  const pool = meaningful.length ? meaningful : paths;
  let best: string[] | null = null;
  for (const p of pool) if (!best || p.length > best.length) best = p;
  return best;
}

export function buildImportPlan(rows: WooRow[], context: ImportContext, options: ImportOptions): ImportPlan {
  const byLegacy = new Map(context.products.filter((p) => p.legacyId).map((p) => [p.legacyId as string, p]));
  const byReference = new Map(context.products.filter((p) => p.reference).map((p) => [p.reference as string, p]));
  const existingNames = new Map<string, ExistingProduct[]>();
  for (const p of context.products) {
    const k = normalizeSearch(p.name);
    existingNames.set(k, [...(existingNames.get(k) ?? []), p]);
  }
  const fileNames = new Map<string, number>();
  for (const r of rows) {
    const k = normalizeSearch(r.name);
    if (k) fileNames.set(k, (fileNames.get(k) ?? 0) + 1);
  }

  // Catégories principales présentes dans le fichier
  const topCounts = new Map<string, number>();
  for (const r of rows) {
    const p = primaryCategoryPath(r.categoryPaths);
    if (p?.[0]) topCounts.set(p[0], (topCounts.get(p[0]) ?? 0) + 1);
  }
  const renameOf = new Map<string, boolean>();
  const topLevelCategories: TopLevelCategory[] = [...topCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, productCount]) => {
      const suggestion = suggestTarget(name, context.categories);
      const chosen = options.categoryTargets[name];
      const targetId = chosen ?? suggestion?.id ?? TARGET_NEW_ROOT;
      renameOf.set(name, chosen === undefined || chosen === suggestion?.id ? (suggestion?.rename ?? false) : false);
      return { name, productCount, targetId, suggested: chosen === undefined };
    });
  const targetOf = new Map(topLevelCategories.map((t) => [t.name, t.targetId]));
  const categoryName = new Map(context.categories.map((c) => [c.id, c.name]));

  const seenLegacy = new Set<string>();
  const planned: PlannedRow[] = rows.map((r) => {
    const reasons: string[] = [];
    const warnings: string[] = [];
    let action: PlannedAction = "create";
    let existingId: string | null = null;

    if (!/^\d+$/.test(r.legacyId)) {
      action = "error";
      reasons.push("Identifiant WooCommerce (ID) manquant ou invalide");
    } else if (seenLegacy.has(r.legacyId)) {
      action = "error";
      reasons.push(`ID ${r.legacyId} présent plusieurs fois dans le fichier`);
    }
    seenLegacy.add(r.legacyId);

    if (action !== "error") {
      if (!r.name || /^auto-draft$/i.test(r.name)) {
        action = "skip";
        reasons.push("Produit sans nom (brouillon automatique WordPress)");
      } else if (r.type.includes("variation")) {
        action = "skip";
        reasons.push(`Variation du produit #${r.parentLegacyId ?? "?"} : les variations ne sont pas importées (le produit parent l'est)`);
      } else if (r.name.length > 200) {
        action = "error";
        reasons.push("Nom trop long (200 caractères maximum)");
      }
    }

    if (action === "create") {
      const existing = byLegacy.get(r.legacyId) ?? (r.sku ? byReference.get(r.sku) : undefined);
      if (existing) {
        existingId = existing.id;
        if (options.duplicateMode === "update") {
          action = "update";
        } else {
          action = "skip";
          reasons.push(`Déjà importé (${existing.legacyId === r.legacyId ? `ID ${r.legacyId}` : `référence ${r.sku}`}) — choisissez « mettre à jour » pour l'actualiser`);
        }
      }
    }

    if (action === "create" || action === "update") {
      const key = normalizeSearch(r.name);
      const sameNameInDb = (existingNames.get(key) ?? []).filter((p) => p.id !== existingId);
      if (sameNameInDb.length) warnings.push(`Doublon potentiel : un produit porte déjà ce nom (${sameNameInDb.length})`);
      if ((fileNames.get(key) ?? 0) > 1) warnings.push("Doublon potentiel : nom présent plusieurs fois dans le fichier");
      if (!r.regularPrice) warnings.push("Aucun tarif : affiché « sur devis »");
      if (!r.images.length) warnings.push("Aucune image");
      if (!wasPublicOnLegacySite(r.published, r.visibility)) warnings.push(`Non public sur l'ancien site (${describeLegacyStatus(r.published, r.visibility)})`);
      if (r.salePrice && r.regularPrice && Number(r.salePrice) >= Number(r.regularPrice)) warnings.push("Tarif promo supérieur ou égal au tarif normal : ignoré");
      if (!r.categoryPaths.length) warnings.push("Aucune catégorie");
      if (!["simple", "variable", ""].includes(r.type.split(",")[0]?.trim() ?? "")) warnings.push(`Type « ${r.type} » importé comme produit simple`);
    }

    const path = primaryCategoryPath(r.categoryPaths);
    let category: PlannedRow["category"] = null;
    if (path?.[0]) {
      const top = path[0];
      const target = targetOf.get(top) ?? TARGET_NEW_ROOT;
      const isNewRoot = target === TARGET_NEW_ROOT;
      let chain: string[];
      if (isNewRoot) chain = [top, ...path.slice(1)];
      else if (isUncategorized(top)) chain = [];
      else chain = renameOf.get(top) ? path.slice(1) : path;
      if (!options.keepSubcategories) chain = isNewRoot ? [top] : [];
      category = {
        rootId: isNewRoot ? null : target,
        rootName: isNewRoot ? null : (categoryName.get(target) ?? null),
        chain,
        legacyPath: path.join(" > "),
      };
    }

    return {
      line: r.line,
      legacyId: r.legacyId,
      name: r.name || "(sans nom)",
      action,
      reasons,
      warnings,
      existingId,
      category,
      regularPrice: r.regularPrice,
      salePrice: r.salePrice && r.regularPrice && Number(r.salePrice) < Number(r.regularPrice) ? r.salePrice : null,
      imageCount: options.importImages ? r.images.length : 0,
      status: options.statusMode === "keep" && wasPublicOnLegacySite(r.published, r.visibility) ? "PUBLISHED" : "DRAFT",
      legacyStatus: describeLegacyStatus(r.published, r.visibility),
    };
  });

  const active = planned.filter((p) => p.action === "create" || p.action === "update");
  return {
    rows: planned,
    topLevelCategories,
    boilerplate: detectBoilerplate(rows.flatMap((r) => [r.shortDescription, r.description])),
    summary: {
      total: planned.length,
      create: planned.filter((p) => p.action === "create").length,
      update: planned.filter((p) => p.action === "update").length,
      skip: planned.filter((p) => p.action === "skip").length,
      error: planned.filter((p) => p.action === "error").length,
      withWarnings: active.filter((p) => p.warnings.length).length,
      images: active.reduce((s, p) => s + p.imageCount, 0),
      priced: active.filter((p) => p.regularPrice).length,
    },
  };
}
