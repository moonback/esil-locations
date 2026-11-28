import { PRICE_UNITS, type PriceUnitKey } from "@/config/business";
import { DEFAULT_IMPORT_OPTIONS, type ImportOptions } from "./plan";

type Params = Record<string, string | string[] | undefined>;
const all = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const one = (v: string | string[] | undefined): string | undefined => all(v)[0];

/** Options d'import lues depuis l'URL ou un formulaire (valeurs inconnues ignorées). */
export function parseImportOptions(p: Params): ImportOptions {
  const unit = one(p.unite);
  const targets: Record<string, string> = {};
  for (const entry of all(p.cible)) {
    const sep = entry.lastIndexOf("::");
    if (sep <= 0) continue;
    const name = entry.slice(0, sep).slice(0, 200);
    const id = entry.slice(sep + 2);
    if (/^[a-z0-9_]{1,40}$/i.test(id)) targets[name] = id;
  }
  const configured = one(p.configure) === "1";
  return {
    statusMode: one(p.statut) === "keep" ? "keep" : "draft",
    duplicateMode: one(p.doublons) === "update" ? "update" : "skip",
    priceUnit: unit && (PRICE_UNITS as string[]).includes(unit) ? (unit as PriceUnitKey) : DEFAULT_IMPORT_OPTIONS.priceUnit,
    keepSubcategories: configured ? one(p.souscat) === "1" : DEFAULT_IMPORT_OPTIONS.keepSubcategories,
    importImages: configured ? one(p.images) === "1" : DEFAULT_IMPORT_OPTIONS.importImages,
    generateReference: one(p.ref) === "1",
    removeBoilerplate: all(p.bp).filter((k) => k.length <= 400).slice(0, 50),
    categoryTargets: targets,
  };
}

export function importOptionsToQuery(o: ImportOptions): string {
  const sp = new URLSearchParams();
  sp.set("configure", "1");
  sp.set("statut", o.statusMode);
  sp.set("doublons", o.duplicateMode);
  sp.set("unite", o.priceUnit);
  if (o.keepSubcategories) sp.set("souscat", "1");
  if (o.importImages) sp.set("images", "1");
  if (o.generateReference) sp.set("ref", "1");
  o.removeBoilerplate.forEach((k) => sp.append("bp", k));
  Object.entries(o.categoryTargets).forEach(([name, id]) => sp.append("cible", `${name}::${id}`));
  return sp.toString();
}
