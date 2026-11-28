import { type Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { CalendarCheck, Info, MessageCircle, ShieldCheck } from "lucide-react";
import { AddToCartPanel } from "@/components/cart/add-to-cart-button";
import { ProductGrid } from "@/components/catalog/product-card";
import { ProductGallery } from "@/components/catalog/product-gallery";
import { Price } from "@/components/catalog/price";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { SectionHeading } from "@/components/ui/section-heading";
import { productJsonLd } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";
import { getCategoryTrail } from "@/lib/services/categories";
import { findSlugByLegacySlug, getPublicProductBySlug } from "@/lib/services/products";
import { getSiteSettings, telHref } from "@/lib/services/settings";
import { formatCents } from "@/lib/utils/money";
import { htmlToPlainText, truncate } from "@/lib/utils/text";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 300;

async function load(slug: string) {
  const product = await getPublicProductBySlug(slug);
  if (product) return product;
  // Ancien slug WooCommerce : redirection permanente vers l'URL actuelle.
  const current = await findSlugByLegacySlug(slug);
  if (current && current !== slug) permanentRedirect(`/produit/${current}`);
  notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);
  if (!product) return { title: "Produit introuvable", robots: { index: false } };
  const description = product.metaDescription ?? truncate(htmlToPlainText(product.shortDescription || product.description), 158);
  const image = product.images[0];
  return buildMetadata({
    title: product.metaTitle ?? product.name,
    description,
    path: `/produit/${product.slug}`,
    image: image ? { url: image.url, width: image.width, height: image.height, alt: image.alt } : null,
  });
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [product, settings] = await Promise.all([load(slug), getSiteSettings()]);
  const trail = await getCategoryTrail(product.category?.id ?? null);
  const crumbs = [
    { name: "Catalogue", href: "/catalogue" },
    ...trail.map((t) => ({ name: t.name, href: `/catalogue/${t.slug}` })),
    { name: product.name, href: `/produit/${product.slug}` },
  ];

  return (
    <>
      <div className="relative isolate pt-[4.5rem]">
        <div aria-hidden="true" className="absolute top-0 right-0 -z-10 h-[30rem] w-[50rem] rounded-full bg-violet/15 blur-[130px]" />
        <div className="container-x pt-8">
          <Breadcrumbs items={crumbs} />
        </div>
        <div className="container-x grid gap-10 py-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7">
            <ProductGallery images={product.images} name={product.name} hint={product.category?.name ?? ""} />
          </div>
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              {product.category ? (
                <Link href={`/catalogue/${product.category.slug}`} className="inline-flex rounded-full border border-white/12 px-3 py-1 text-xs font-bold tracking-wide text-lime uppercase transition-colors hover:border-lime">
                  {product.category.name}
                </Link>
              ) : null}
              <h1 className="mt-4 text-3xl leading-[1.05] font-extrabold sm:text-4xl lg:text-5xl">{product.name}</h1>
              {product.reference ? <p className="mt-3 text-sm text-muted">Référence : <span className="font-mono text-paper/80">{product.reference}</span></p> : null}

              <div className="mt-8 rounded-3xl border border-white/10 bg-ink-2 p-6">
                <p className="mb-1 text-xs font-bold tracking-[0.18em] text-muted uppercase">Tarif indicatif</p>
                <Price cents={product.priceCents} regularCents={product.regularPriceCents} unit={product.priceUnit} note={product.priceNote} size="lg" />
                {product.depositCents !== null ? <p className="mt-2 text-sm text-muted">Caution indicative : {formatCents(product.depositCents)}</p> : null}
                <div className="mt-6">
                  <AddToCartPanel
                    product={{
                      id: product.id,
                      slug: product.slug,
                      name: product.name,
                      imageUrl: product.images[0]?.url ?? null,
                      priceCents: product.priceCents,
                      priceUnit: product.priceUnit,
                      stockQuantity: product.stockQuantity,
                      isAvailable: product.isAvailable,
                    }}
                  />
                </div>
                <p className="mt-5 flex gap-2 border-t border-white/8 pt-5 text-xs leading-relaxed text-muted">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {settings.priceDisplayNote} L&apos;ajout à la sélection ne constitue pas une réservation.
                </p>
              </div>

              <ul className="mt-6 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <li className="flex items-center gap-3 rounded-2xl border border-white/8 p-4">
                  <CalendarCheck className="size-5 text-lime" aria-hidden="true" /> Disponibilité confirmée dans le devis
                </li>
                <li className="flex items-center gap-3 rounded-2xl border border-white/8 p-4">
                  <ShieldCheck className="size-5 text-lime" aria-hidden="true" /> Demande sans engagement
                </li>
              </ul>
              {settings.phone ? (
                <a href={telHref(settings.phone)} className="mt-3 flex items-center gap-3 rounded-2xl border border-white/8 p-4 text-sm transition-colors hover:border-lime">
                  <MessageCircle className="size-5 text-lime" aria-hidden="true" /> Une question ? Appelez le <strong>{settings.phone}</strong>
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {product.shortDescription || product.description || product.additionalInfo ? (
        <section className="container-x grid gap-12 py-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="mb-6 text-3xl font-extrabold">Description</h2>
            {product.shortDescription ? <div className="prose-esil mb-8 text-lg" dangerouslySetInnerHTML={{ __html: product.shortDescription }} /> : null}
            {product.description ? <div className="prose-esil" dangerouslySetInnerHTML={{ __html: product.description }} /> : null}
          </div>
          {product.additionalInfo ? (
            <aside className="lg:col-span-5">
              <div className="rounded-3xl border border-white/8 bg-ink-2 p-7">
                <h2 className="mb-4 font-sans text-xl font-bold tracking-normal">Informations complémentaires</h2>
                <div className="prose-esil text-sm" dangerouslySetInnerHTML={{ __html: product.additionalInfo }} />
              </div>
            </aside>
          ) : null}
        </section>
      ) : null}

      {product.related.length ? (
        <section className="container-x py-12" aria-labelledby="related-title">
          <SectionHeading eyebrow="À associer" title={<span id="related-title">Produits associés</span>} />
          <div className="mt-10">
            <ProductGrid products={product.related.slice(0, 8)} />
          </div>
        </section>
      ) : null}

      <JsonLd
        data={productJsonLd({
          name: product.name,
          slug: product.slug,
          description: truncate(htmlToPlainText(product.shortDescription || product.description), 500),
          reference: product.reference,
          images: product.images.map((i) => i.url),
          priceCents: product.priceCents,
          isAvailable: product.isAvailable,
          categoryName: product.category?.name ?? null,
          brandName: settings.companyName,
        })}
      />
    </>
  );
}
