"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { CATALOG_SORTS } from "@/config/catalog";
import { cn } from "@/lib/utils/cn";

function useUpdateParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const update = (changes: Record<string, string | null>) => {
    const sp = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") sp.delete(k);
      else sp.set(k, v);
    }
    if (!("page" in changes)) sp.delete("page");
    const qs = sp.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  return { update, isPending, searchParams };
}

/** Recherche instantanée (déclenchée 300 ms après la frappe). */
export function CatalogSearch() {
  const { update, isPending, searchParams } = useUpdateParams();
  const current = searchParams.get("q") ?? "";
  const [value, setValue] = useState(current);
  const [seen, setSeen] = useState(current);
  const lastSent = useRef(current);
  // URL modifiée ailleurs (lien, retour arrière) : on resynchronise le champ pendant le rendu.
  if (current !== seen) {
    setSeen(current);
    if (current !== value.trim()) setValue(current);
  }
  useEffect(() => {
    lastSent.current = seen;
  }, [seen]);
  useEffect(() => {
    if (value.trim() === lastSent.current.trim()) return;
    const t = setTimeout(() => {
      lastSent.current = value.trim();
      update({ q: value.trim() || null });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <form
      role="search"
      className="relative"
      onSubmit={(e) => {
        e.preventDefault();
        lastSent.current = value.trim();
        update({ q: value.trim() || null });
      }}
    >
      <label htmlFor="catalog-search" className="sr-only">Rechercher dans le catalogue</label>
      <Search className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        id="catalog-search"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Rechercher un équipement, une marque…"
        autoComplete="off"
        className="h-14 w-full rounded-full border border-white/12 bg-ink-2 pr-12 pl-13 text-base outline-none placeholder:text-muted-2 focus:border-violet focus:ring-4 focus:ring-violet/20"
      />
      {isPending ? (
        <Loader2 className="absolute top-1/2 right-5 size-5 -translate-y-1/2 animate-spin text-violet-300" aria-label="Chargement" />
      ) : value ? (
        <button type="button" onClick={() => setValue("")} className="absolute top-1/2 right-4 grid size-8 -translate-y-1/2 place-items-center rounded-full hover:bg-white/10" aria-label="Effacer la recherche">
          <X className="size-4" />
        </button>
      ) : null}
    </form>
  );
}

export function SortSelect() {
  const { update, searchParams } = useUpdateParams();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="sort" className="text-sm whitespace-nowrap text-muted">Trier par</label>
      <select
        id="sort"
        value={searchParams.get("tri") ?? "popularite"}
        onChange={(e) => update({ tri: e.target.value === "popularite" ? null : e.target.value })}
        className="h-11 rounded-full border border-white/12 bg-ink-2 px-4 text-sm font-semibold outline-none focus:border-violet"
      >
        {Object.entries(CATALOG_SORTS).map(([k, label]) => (
          <option key={k} value={k}>{label}</option>
        ))}
      </select>
    </div>
  );
}

export function PriceAndAvailabilityFilter({ range }: { range: { min: number; max: number } | null }) {
  const { update, searchParams } = useUpdateParams();
  const urlMin = searchParams.get("prix_min") ?? "";
  const urlMax = searchParams.get("prix_max") ?? "";
  const [min, setMin] = useState(urlMin);
  const [max, setMax] = useState(urlMax);
  const [seen, setSeen] = useState(`${urlMin}|${urlMax}`);
  if (seen !== `${urlMin}|${urlMax}`) {
    setSeen(`${urlMin}|${urlMax}`);
    setMin(urlMin);
    setMax(urlMax);
  }
  const apply = () => update({ prix_min: min.replace(/\D/g, "") || null, prix_max: max.replace(/\D/g, "") || null });
  const onlyAvailable = searchParams.get("dispo") === "1";
  return (
    <div className="space-y-6">
      {range ? (
        <fieldset>
          <legend className="mb-3 text-sm font-bold">Tarif indicatif (€)</legend>
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              apply();
            }}
          >
            <label className="sr-only" htmlFor="prix-min">Tarif minimum</label>
            <input id="prix-min" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} onBlur={apply} placeholder={String(range.min)} className="h-11 w-full rounded-xl border border-white/12 bg-ink-2 px-3 text-sm outline-none focus:border-violet" />
            <span className="text-muted" aria-hidden="true">–</span>
            <label className="sr-only" htmlFor="prix-max">Tarif maximum</label>
            <input id="prix-max" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} onBlur={apply} placeholder={String(range.max)} className="h-11 w-full rounded-xl border border-white/12 bg-ink-2 px-3 text-sm outline-none focus:border-violet" />
            <button type="submit" className="sr-only">Appliquer</button>
          </form>
          <p className="mt-2 text-xs text-muted">Les produits « sur devis » sont exclus de ce filtre.</p>
        </fieldset>
      ) : null}
      <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
        Disponibles uniquement
        <input
          type="checkbox"
          checked={onlyAvailable}
          onChange={(e) => update({ dispo: e.target.checked ? "1" : null })}
          className="peer sr-only"
        />
        <span aria-hidden="true" className={cn("relative h-6 w-11 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-violet/30", onlyAvailable ? "bg-lime" : "bg-white/15")}>
          <span className={cn("absolute top-1 size-4 rounded-full bg-ink transition-all", onlyAvailable ? "left-6" : "left-1 bg-paper")} />
        </span>
      </label>
    </div>
  );
}

/** Tiroir de filtres sur mobile. */
export function MobileFiltersToggle({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="mobile-filters" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/12 px-4 text-sm font-semibold">
        <SlidersHorizontal className="size-4" aria-hidden="true" /> Filtres
      </button>
      <div id="mobile-filters" hidden={!open} className="mt-4 rounded-3xl border border-white/10 bg-ink-2 p-5">
        {children}
      </div>
    </div>
  );
}
