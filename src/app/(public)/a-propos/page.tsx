import { type Metadata } from "next";
import { PageIntro } from "@/components/catalog/catalog-view";
import { CtaBand, Process, Services } from "@/components/home/sections";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { sanitizeRichText } from "@/lib/security/sanitize";
import { buildMetadata } from "@/lib/seo/metadata";
import { getSiteSettings } from "@/lib/services/settings";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  return buildMetadata({
    title: s.about.title ?? "À propos d'ESIL Locations",
    description: s.about.intro ?? "ESIL Locations, spécialiste de la location de matériel et d'animations événementielles.",
    path: "/a-propos",
  });
}

export default async function AboutPage() {
  const s = await getSiteSettings();
  const body = s.about.body ? sanitizeRichText(s.about.body) : "";
  return (
    <>
      <PageIntro
        eyebrow="À propos"
        title={s.about.title ?? "ESIL Locations"}
        description={s.about.intro ?? "Location de sonorisation, d'éclairage, de jeux et de décoration pour les particuliers, les entreprises et les associations."}
      >
        <Breadcrumbs items={[{ name: "À propos", href: "/a-propos" }]} />
      </PageIntro>
      {body ? (
        <section className="container-x pb-16">
          <div className="prose-esil max-w-3xl text-lg" dangerouslySetInnerHTML={{ __html: body }} />
        </section>
      ) : null}
      <Services />
      <Process />
      <CtaBand title={s.homepage.ctaTitle} text={s.homepage.ctaText} phone={s.phone} />
    </>
  );
}
