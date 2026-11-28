import { normalizeHeader } from "./csv";

/** Colonnes reconnues : export WooCommerce en français et en anglais. */
const COLUMN_ALIASES = {
  id: ["ID"],
  type: ["Type"],
  sku: ["UGS", "SKU"],
  name: ["Nom", "Name"],
  published: ["Publié", "Published"],
  featured: ["Mis en avant ?", "Is featured?"],
  visibility: ["Visibilité dans le catalogue", "Visibility in catalog"],
  shortDescription: ["Description courte", "Short description"],
  description: ["Description"],
  inStock: ["En stock ?", "In stock?"],
  stock: ["Stock"],
  salePrice: ["Tarif promo", "Sale price"],
  regularPrice: ["Tarif régulier", "Regular price"],
  categories: ["Catégories", "Categories"],
  tags: ["Étiquettes", "Tags"],
  images: ["Images"],
  parent: ["Parent"],
  upsells: ["Produits suggérés", "Upsells"],
  crossSells: ["Ventes croisées", "Cross-sells"],
  weight: ["Poids (kg)", "Weight (kg)"],
  length: ["Longueur (cm)", "Length (cm)"],
  width: ["Largeur (cm)", "Width (cm)"],
  height: ["Hauteur (cm)", "Height (cm)"],
  slug: ["Slug", "post_name"],
} as const;

export type WooColumn = keyof typeof COLUMN_ALIASES;

const ALIAS_LOOKUP: Map<string, WooColumn> = new Map(
  (Object.entries(COLUMN_ALIASES) as [WooColumn, readonly string[]][]).flatMap(([key, aliases]) => aliases.map((a) => [normalizeHeader(a), key] as const)),
);

export type ColumnMapping = { mapped: Partial<Record<WooColumn, string>>; missingRequired: WooColumn[]; unknown: string[] };

export const REQUIRED_COLUMNS: WooColumn[] = ["id", "name"];

export function mapColumns(headers: string[]): ColumnMapping {
  const mapped: Partial<Record<WooColumn, string>> = {};
  const unknown: string[] = [];
  for (const h of headers) {
    const key = ALIAS_LOOKUP.get(normalizeHeader(h));
    if (key && !mapped[key]) mapped[key] = h;
    else if (!key) unknown.push(h);
  }
  return { mapped, missingRequired: REQUIRED_COLUMNS.filter((c) => !mapped[c]), unknown };
}

export type WooRow = {
  line: number;
  legacyId: string;
  type: string;
  sku: string | null;
  name: string;
  published: "1" | "0" | "-1" | string;
  featured: boolean;
  visibility: string;
  shortDescription: string;
  description: string;
  regularPrice: string | null;
  salePrice: string | null;
  categoryPaths: string[][];
  tags: string[];
  images: string[];
  parentLegacyId: string | null;
  relatedLegacyIds: string[];
  inStock: boolean | null;
  stock: number | null;
  slug: string | null;
  dimensions: { weight: string | null; length: string | null; width: string | null; height: string | null };
};

/** Découpe une liste séparée par des virgules en respectant l'échappement « \, ». */
export function splitEscapedList(value: string): string[] {
  const out: string[] = [];
  let current = "";
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (ch === "\\" && value[i + 1] === ",") {
      current += ",";
      i += 1;
    } else if (ch === ",") {
      out.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out.map((s) => s.replace(/\\+$/, "").trim()).filter(Boolean);
}

/** "Sonorisation > Micro > Micro HF, Sonorisation" → [["Sonorisation","Micro","Micro HF"],["Sonorisation"]] */
export function parseCategoryPaths(value: string): string[][] {
  const seen = new Set<string>();
  const paths: string[][] = [];
  for (const entry of splitEscapedList(value)) {
    const path = entry
      .split(">")
      .map((s) => s.replace(/\\/g, "").replace(/\s+/g, " ").trim())
      .filter(Boolean);
    const key = path.join(" > ");
    if (path.length && !seen.has(key)) {
      seen.add(key);
      paths.push(path);
    }
  }
  return paths;
}

/** Prix WooCommerce ("45", "45.5", "45,50") → "45.50" ; vide ou invalide → null. */
export function parseWooPrice(value: string | undefined): string | null {
  const v = (value ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (!v || !/^\d{1,8}(\.\d{1,4})?$/.test(v)) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n.toFixed(2);
}

function parseIdList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim().replace(/^id:/i, ""))
    .filter((s) => /^\d+$/.test(s));
}

/** Les exports WooCommerce échappent les retours à la ligne en « \n » littéral (parfois précédé de \r). */
export function unescapeWooText(value: string | undefined): string {
  return (value ?? "").replace(/\r/g, "").replace(/\\n/g, "\n").replace(/\\r/g, "").replace(/\\"/g, '"');
}

export function toWooRow(raw: Record<string, string>, mapping: ColumnMapping, line: number): WooRow {
  const get = (col: WooColumn): string => {
    const header = mapping.mapped[col];
    return header ? (raw[header] ?? "").toString() : "";
  };
  const stockRaw = get("stock").trim();
  const inStockRaw = get("inStock").trim();
  return {
    line,
    legacyId: get("id").trim(),
    type: get("type").trim().toLowerCase() || "simple",
    sku: get("sku").trim() || null,
    name: get("name").replace(/\s+/g, " ").trim(),
    published: get("published").trim(),
    featured: get("featured").trim() === "1",
    visibility: get("visibility").trim().toLowerCase() || "visible",
    shortDescription: unescapeWooText(get("shortDescription")),
    description: unescapeWooText(get("description")),
    regularPrice: parseWooPrice(get("regularPrice")),
    salePrice: parseWooPrice(get("salePrice")),
    categoryPaths: parseCategoryPaths(get("categories")),
    tags: splitEscapedList(get("tags")).slice(0, 30),
    images: get("images")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^https?:\/\//i.test(s)),
    parentLegacyId: parseIdList(get("parent"))[0] ?? null,
    relatedLegacyIds: [...new Set([...parseIdList(get("upsells")), ...parseIdList(get("crossSells"))])],
    inStock: inStockRaw === "" ? null : inStockRaw === "1",
    stock: /^\d+$/.test(stockRaw) ? Number(stockRaw) : null,
    slug: get("slug").trim() || null,
    dimensions: {
      weight: get("weight").trim() || null,
      length: get("length").trim() || null,
      width: get("width").trim() || null,
      height: get("height").trim() || null,
    },
  };
}

/** Libellé lisible du statut d'origine. */
export function describeLegacyStatus(published: string, visibility: string): string {
  const p = published === "1" ? "publié" : published === "-1" ? "privé" : "brouillon";
  const v: Record<string, string> = { visible: "visible", catalog: "catalogue seul", search: "recherche seule", hidden: "masqué" };
  return `${p} · ${v[visibility] ?? visibility}`;
}

export function wasPublicOnLegacySite(published: string, visibility: string): boolean {
  return published === "1" && visibility !== "hidden";
}
