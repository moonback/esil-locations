export const CATALOG_SORTS = {
  popularite: "Popularité",
  "nom-asc": "Nom (A → Z)",
  "nom-desc": "Nom (Z → A)",
  "prix-asc": "Tarif croissant",
  "prix-desc": "Tarif décroissant",
  nouveautes: "Nouveautés",
} as const;
export type CatalogSort = keyof typeof CATALOG_SORTS;

export function isCatalogSort(value: string | undefined): value is CatalogSort {
  return value !== undefined && value in CATALOG_SORTS;
}
