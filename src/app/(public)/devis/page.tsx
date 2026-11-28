import { type Metadata } from "next";
import { PageIntro } from "@/components/catalog/catalog-view";
import { QuoteForm } from "@/components/quote/quote-form";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { createFormToken } from "@/lib/security/form-token";
import { buildMetadata } from "@/lib/seo/metadata";
import { todayInParis } from "@/lib/utils/dates";

export const metadata: Metadata = buildMetadata({
  title: "Demande de devis",
  description: "Demandez votre devis de location de matériel événementiel : sonorisation, éclairage, jeux, décoration.",
  path: "/devis",
});

export const dynamic = "force-dynamic";

export default function QuotePage() {
  return (
    <>
      <PageIntro eyebrow="Sans engagement" title="Demande de devis" description="Quelques informations sur votre événement et nous revenons vers vous avec une proposition sur mesure.">
        <Breadcrumbs items={[{ name: "Ma sélection", href: "/panier" }, { name: "Demande de devis", href: "/devis" }]} />
      </PageIntro>
      <div className="container-x pb-12">
        <QuoteForm formToken={createFormToken()} today={todayInParis()} />
      </div>
    </>
  );
}
