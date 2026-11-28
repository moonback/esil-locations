import { type Metadata } from "next";
import { CartView } from "@/components/cart/cart-view";
import { PageIntro } from "@/components/catalog/catalog-view";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({ title: "Ma sélection", path: "/panier", noindex: true });

export default function CartPage() {
  return (
    <>
      <PageIntro eyebrow="Panier de location" title="Ma sélection" description="Ajustez les quantités puis envoyez votre demande : nous vous répondons avec un devis détaillé.">
        <Breadcrumbs items={[{ name: "Ma sélection", href: "/panier" }]} />
      </PageIntro>
      <div className="container-x pb-12">
        <CartView />
      </div>
    </>
  );
}
