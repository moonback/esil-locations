import { type Metadata } from "next";
import { CatalogView, PageIntro } from "@/components/catalog/catalog-view";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { catalogHref, hasActiveFilters, parseCatalogParams, type RawSearchParams } from "@/lib/catalog-params";
import { buildMetadata } from "@/lib/seo/metadata";
import { getPublicCategoryTree } from "@/lib/services/categories";
import { getPublicPriceRange, listPublicProducts } from "@/lib/services/products";

type Props = { searchParams: Promise<RawSearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = parseCatalogParams(await searchParams);
  return buildMetadata({
    title: params.q ? `Recherche « ${params.q} »` : params.page > 1 ? `Catalogue de location — page ${params.page}` : "Catalogue de location de matériel événementiel",
    description: "Tout le matériel ESIL Locations : sonorisation, éclairage, bornes d'arcade, jeux, décoration et packs. Tarifs indicatifs et demande de devis en ligne.",
    path: catalogHref("/catalogue", { page: params.page }),
    noindex: hasActiveFilters(params),
  });
}

export default async function CataloguePage({ searchParams }: Props) {
  const params = parseCatalogParams(await searchParams);
  const [tree, result, priceRange] = await Promise.all([
    getPublicCategoryTree(),
    listPublicProducts({ q: params.q, sort: params.sort, page: params.page, minPrice: params.minPrice, maxPrice: params.maxPrice, onlyAvailable: params.onlyAvailable }),
    getPublicPriceRange(),
  ]);
  return (
    <>
      <PageIntro eyebrow="Catalogue" title="Tout le matériel pour vos événements" description="Recherchez, filtrez et ajoutez les équipements à votre sélection : nous vous répondons avec un devis personnalisé.">
        <Breadcrumbs items={[{ name: "Catalogue", href: "/catalogue" }]} />
      </PageIntro>
      <CatalogView basePath="/catalogue" tree={tree} activeSlug={null} trailSlugs={[]} params={params} result={result} priceRange={priceRange} />
    </>
  );
}
