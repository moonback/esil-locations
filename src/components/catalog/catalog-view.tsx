import Link from "next/link";
import { Suspense } from "react";
import { SearchX } from "lucide-react";
import { type CategoryNode } from "@/lib/services/categories";
import { type CatalogResult } from "@/lib/services/products";
import { catalogHref, hasActiveFilters, type CatalogParams } from "@/lib/catalog-params";
import { Pagination } from "@/components/ui/pagination";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { ProductGrid } from "./product-card";
import { CatalogSearch, MobileFiltersToggle, PriceAndAvailabilityFilter, SortSelect } from "./catalog-filters";

function CategoryTreeNav({ nodes, activeSlug, trailSlugs, params, depth = 0 }: { nodes: CategoryNode[]; activeSlug: string | null; trailSlugs: Set<string>; params: CatalogParams; depth?: number }) {
  return (
    <ul className={cn(depth > 0 && "mt-1 ml-3 border-l border-white/10 pl-3")}>
      {nodes
        .filter((n) => n.productCount > 0)
        .map((n) => {
          const active = n.slug === activeSlug;
          const open = trailSlugs.has(n.slug);
          return (
            <li key={n.id}>
              <Link
                href={catalogHref(`/catalogue/${n.slug}`, { ...params, page: 1 })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
                  active ? "bg-violet font-bold text-white" : "text-paper/80 hover:bg-white/5 hover:text-paper",
                  depth === 0 && "font-semibold",
                )}
              >
                <span className="line-clamp-1">{n.name}</span>
                <span className={cn("text-xs", active ? "text-white/80" : "text-muted")}>{n.productCount}</span>
              </Link>
              {open && n.children.length ? <CategoryTreeNav nodes={n.children} activeSlug={activeSlug} trailSlugs={trailSlugs} params={params} depth={depth + 1} /> : null}
            </li>
          );
        })}
    </ul>
  );
}

export function CatalogView({
  basePath,
  tree,
  activeSlug,
  trailSlugs,
  params,
  result,
  priceRange,
}: {
  basePath: string;
  tree: CategoryNode[];
  activeSlug: string | null;
  trailSlugs: string[];
  params: CatalogParams;
  result: CatalogResult;
  priceRange: { min: number; max: number } | null;
}) {
  const trail = new Set(trailSlugs);
  const filters = (
    <div className="space-y-8">
      <div>
        <p className="mb-3 text-sm font-bold">Catégories</p>
        <Link
          href={catalogHref("/catalogue", { ...params, page: 1 })}
          aria-current={!activeSlug ? "page" : undefined}
          className={cn("mb-1 flex rounded-xl px-3 py-2 text-sm font-semibold transition-colors", !activeSlug ? "bg-violet text-white" : "text-paper/80 hover:bg-white/5")}
        >
          Tout le catalogue
        </Link>
        <CategoryTreeNav nodes={tree} activeSlug={activeSlug} trailSlugs={trail} params={params} />
      </div>
      <Suspense>
        <PriceAndAvailabilityFilter range={priceRange} />
      </Suspense>
    </div>
  );

  return (
    <div className="container-x grid gap-10 pb-12 lg:grid-cols-[17rem_1fr]">
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-2 scrollbar-none">{filters}</div>
      </aside>
      <div className="min-w-0">
        <div className="flex flex-col gap-4">
          <Suspense>
            <CatalogSearch />
          </Suspense>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted" aria-live="polite" data-testid="catalog-count">
              <strong className="text-paper">{result.total}</strong> équipement{result.total > 1 ? "s" : ""}
              {params.q ? <> pour « <strong className="text-paper">{params.q}</strong> »</> : null}
            </p>
            <div className="flex items-center gap-2">
              <MobileFiltersToggle>{filters}</MobileFiltersToggle>
              <Suspense>
                <SortSelect />
              </Suspense>
            </div>
          </div>
        </div>
        <div className="mt-8">
          {result.items.length ? (
            <ProductGrid products={result.items} priorityCount={4} />
          ) : (
            <div className="grid place-items-center rounded-3xl border border-dashed border-white/15 px-6 py-20 text-center">
              <SearchX className="size-10 text-muted" aria-hidden="true" />
              <h2 className="mt-5 text-2xl font-bold">Aucun équipement trouvé</h2>
              <p className="mt-2 max-w-md text-muted">
                {hasActiveFilters(params) ? "Essayez d'élargir votre recherche ou de retirer un filtre." : "Cette catégorie ne contient pas encore d'équipement en ligne."}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {hasActiveFilters(params) ? <ButtonLink href={basePath} variant="outline">Réinitialiser les filtres</ButtonLink> : null}
                <ButtonLink href="/contact" variant="primary">Nous demander conseil</ButtonLink>
              </div>
            </div>
          )}
        </div>
        <Pagination className="mt-12" page={result.page} pageCount={result.pageCount} hrefFor={(page) => catalogHref(basePath, { ...params, page })} />
      </div>
    </div>
  );
}

export function PageIntro({ eyebrow, title, description, children }: { eyebrow?: string; title: string; description?: string | null; children?: React.ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden pt-[4.5rem]">
      <div aria-hidden="true" className="absolute top-0 left-1/2 -z-10 h-[28rem] w-[70rem] -translate-x-1/2 rounded-full bg-violet/20 blur-[130px]" />
      <div className="grid-lines absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden="true" />
      <div className="container-x pt-12 pb-12 sm:pt-16">
        {children}
        {eyebrow ? <p className="mt-6 text-xs font-bold tracking-[0.22em] text-lime uppercase">{eyebrow}</p> : null}
        <h1 className="mt-3 max-w-5xl text-5xl leading-[0.95] font-extrabold sm:text-6xl lg:text-7xl">{title}</h1>
        {description ? <p className="mt-6 max-w-3xl text-lg leading-relaxed text-paper/70">{description}</p> : null}
      </div>
    </section>
  );
}
