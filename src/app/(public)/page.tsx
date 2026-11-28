import { type Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { ProductGrid } from "@/components/catalog/product-card";
import { Hero } from "@/components/home/hero";
import { Advantages, CategoryBento, CtaBand, Process, Services } from "@/components/home/sections";
import { ButtonLink } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { buildMetadata } from "@/lib/seo/metadata";
import { getPublicCategoryTree } from "@/lib/services/categories";
import { getFeaturedProducts } from "@/lib/services/products";
import { getSiteSettings } from "@/lib/services/settings";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  return {
    ...buildMetadata({
      title: s.defaultMetaTitle ?? "ESIL Locations — Location de sonorisation, éclairage et animations",
      description:
        s.defaultMetaDescription ??
        "Location de matériel événementiel : sonorisation, jeux de lumière, bornes d'arcade, jeux et décoration. Composez votre sélection et demandez votre devis.",
      path: "/",
    }),
    title: { absolute: s.defaultMetaTitle ?? "ESIL Locations — Location de sonorisation, éclairage et animations" },
  };
}

export default async function HomePage() {
  const [settings, tree, featured] = await Promise.all([getSiteSettings(), getPublicCategoryTree(), getFeaturedProducts(8)]);
  const categories = tree.filter((c) => c.productCount > 0);
  const productCount = categories.reduce((s, c) => s + c.productCount, 0);
  const hp = settings.homepage;

  return (
    <>
      <Hero
        eyebrow={hp.heroEyebrow}
        title={hp.heroTitle}
        subtitle={hp.heroSubtitle}
        stats={hp.stats}
        productCount={productCount}
        categoryNames={categories.map((c) => c.name)}
        imageUrl={settings.heroImageUrl}
      />

      <section className="container-x py-24" aria-labelledby="intro-title">
        <div className="grid gap-10 lg:grid-cols-12">
          <h2 id="intro-title" className="text-4xl leading-[1.02] font-extrabold sm:text-5xl lg:col-span-6">
            {hp.introTitle}
          </h2>
          <div className="lg:col-span-5 lg:col-start-8">
            <p className="text-lg leading-relaxed whitespace-pre-line text-paper/75">{hp.introText}</p>
            <ButtonLink href="/a-propos" variant="ghost" className="mt-6 -ml-4">
              Découvrir ESIL <ArrowRight className="size-4" aria-hidden="true" />
            </ButtonLink>
          </div>
        </div>
      </section>

      <CategoryBento categories={categories.slice(0, 7).map((c) => ({ name: c.name, slug: c.slug, count: c.productCount, description: c.description }))} />

      {featured.length ? (
        <section className="container-x pb-24" aria-labelledby="popular-title">
          <SectionHeading
            eyebrow="Les incontournables"
            title={<span id="popular-title">Les équipements les plus demandés</span>}
            action={<ButtonLink href="/catalogue?tri=popularite" variant="outline">Tout voir</ButtonLink>}
          />
          <div className="mt-12">
            <ProductGrid products={featured} />
          </div>
        </section>
      ) : null}

      <Services />
      <Advantages serviceArea={settings.serviceArea} productCount={productCount} />
      <Process />
      <CtaBand title={hp.ctaTitle} text={hp.ctaText} phone={settings.phone} />
    </>
  );
}
