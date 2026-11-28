import { isCatalogSort, type CatalogSort } from "@/config/catalog";

export type RawSearchParams = Record<string, string | string[] | undefined>;

export type CatalogParams = { q?: string; sort: CatalogSort; page: number; minPrice?: number; maxPrice?: number; onlyAvailable: boolean };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function parseIntParam(v: string | undefined, min: number, max: number): number | undefined {
  if (!v || !/^\d{1,7}$/.test(v)) return undefined;
  const n = Number(v);
  return n >= min && n <= max ? n : undefined;
}

/** Lecture défensive des paramètres d'URL du catalogue. */
export function parseCatalogParams(sp: RawSearchParams): CatalogParams {
  const q = first(sp.q)?.trim().slice(0, 100) || undefined;
  const tri = first(sp.tri);
  let minPrice = parseIntParam(first(sp.prix_min), 0, 1_000_000);
  let maxPrice = parseIntParam(first(sp.prix_max), 0, 1_000_000);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
  return {
    q,
    sort: isCatalogSort(tri) ? tri : "popularite",
    page: parseIntParam(first(sp.page), 1, 10_000) ?? 1,
    minPrice,
    maxPrice,
    onlyAvailable: first(sp.dispo) === "1",
  };
}

export function catalogHref(basePath: string, params: Partial<CatalogParams>): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.minPrice !== undefined) sp.set("prix_min", String(params.minPrice));
  if (params.maxPrice !== undefined) sp.set("prix_max", String(params.maxPrice));
  if (params.onlyAvailable) sp.set("dispo", "1");
  if (params.sort && params.sort !== "popularite") sp.set("tri", params.sort);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function hasActiveFilters(p: CatalogParams): boolean {
  return Boolean(p.q || p.minPrice !== undefined || p.maxPrice !== undefined || p.onlyAvailable);
}
