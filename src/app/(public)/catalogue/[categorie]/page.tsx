import { type Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogView, PageIntro } from "@/components/catalog/catalog-view";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { catalogHref, hasActiveFilters, parseCatalogParams, type RawSearchParams } from "@/lib/catalog-params";
import { sanitizeRichText } from "@/lib/security/sanitize";
import { itemListJsonLd } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";
import { getCategoryBySlug, getCategoryTrail, getPublicCategoryTree, type CategoryNode } from "@/lib/services/categories";
import { getPublicPriceRange, listPublicProducts } from "@/lib/services/products";

type Props = { params: Promise<{ categorie: string }>; searchParams: Promise<RawSearchParams> };

function findNode(nodes: CategoryNode[], slug: string): CategoryNode | null {
  for (const n of nodes) {
    if (n.slug === slug) return n;
    const found = findNode(n.children, slug);
    if (found) return found;
  }
  return null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { categorie } = await params;
  const category = await getCategoryBySlug(categorie);
  if (!category) return { title: "Catégorie introuvable" };
  const p = parseCatalogParams(await searchParams);
  const title = category.metaTitle ?? `Location ${category.name}${p.page > 1 ? ` — page ${p.page}` : ""}`;
  return buildMetadata({
    title,
    description: category.metaDescription ?? category.description ?? `Location ${category.name.toLowerCase()} pour vos événements : découvrez notre sélection et demandez votre devis.`,
    path: catalogHref(`/catalogue/${category.slug}`, { page: p.page }),
    noindex: hasActiveFilters(p),
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { categorie } = await params;
  const category = await getCategoryBySlug(categorie);
  if (!category) notFound();
  const p = parseCatalogParams(await searchParams);
  const [tree, trail, result, priceRange] = await Promise.all([
    getPublicCategoryTree(),
    getCategoryTrail(category.id),
    listPublicProducts({ categoryId: category.id, q: p.q, sort: p.sort, page: p.page, minPrice: p.minPrice, maxPrice: p.maxPrice, onlyAvailable: p.onlyAvailable }),
    getPublicPriceRange(),
  ]);
  const node = findNode(tree, category.slug);
  const children = node?.children.filter((c) => c.productCount > 0) ?? [];
  const seo = category.seoContent ? sanitizeRichText(category.seoContent) : "";
  const crumbs = [{ name: "Catalogue", href: "/catalogue" }, ...trail.map((t) => ({ name: t.name, href: `/catalogue/${t.slug}` }))];

  return (
    <>
      <PageIntro eyebrow={`${node?.productCount ?? result.total} équipements`} title={category.name} description={category.description}>
        <Breadcrumbs items={crumbs} />
      </PageIntro>
      {children.length ? (
        <div className="container-x -mt-4 mb-10">
          <ul className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
            {children.map((c) => (
              <li key={c.id}>
                <Link href={`/catalogue/${c.slug}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-white/12 px-4 text-sm font-semibold whitespace-nowrap transition-colors hover:border-lime hover:text-lime">
                  {c.name} <span className="text-xs text-muted">{c.productCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <CatalogView basePath={`/catalogue/${category.slug}`} tree={tree} activeSlug={category.slug} trailSlugs={trail.map((t) => t.slug)} params={p} result={result} priceRange={priceRange} />
      {seo && p.page === 1 ? (
        <section className="container-x mt-12">
          <div className="prose-esil max-w-3xl" dangerouslySetInnerHTML={{ __html: seo }} />
        </section>
      ) : null}
      <JsonLd data={itemListJsonLd(category.name, result.items)} />
    </>
  );
}
