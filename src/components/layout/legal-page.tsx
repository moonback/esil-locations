import { type Metadata } from "next";
import { notFound } from "next/navigation";
import { PageIntro } from "@/components/catalog/catalog-view";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { buildMetadata } from "@/lib/seo/metadata";
import { getPublishedPage } from "@/lib/services/pages";
import { formatDate } from "@/lib/utils/dates";

export async function legalMetadata(slug: string): Promise<Metadata> {
  const page = await getPublishedPage(slug);
  if (!page) return { title: "Page introuvable" };
  return buildMetadata({ title: page.title, description: page.metaDescription, path: `/${slug}` });
}

/** Page éditoriale administrable (mentions légales, confidentialité, CGL). */
export async function LegalPage({ slug }: { slug: string }) {
  const page = await getPublishedPage(slug);
  if (!page) notFound();
  return (
    <>
      <PageIntro title={page.title}>
        <Breadcrumbs items={[{ name: page.title, href: `/${slug}` }]} />
      </PageIntro>
      <article className="container-x pb-12">
        <div className="prose-esil max-w-3xl" dangerouslySetInnerHTML={{ __html: page.content }} />
        <p className="mt-12 text-sm text-muted">Dernière mise à jour : {formatDate(page.updatedAt)}</p>
      </article>
    </>
  );
}
