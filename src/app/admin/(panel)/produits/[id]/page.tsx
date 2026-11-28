import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { ActionButton } from "@/components/admin/misc-actions";
import { ImageManager } from "@/components/admin/image-manager";
import { ProductForm } from "@/components/admin/product-form";
import { AdminHeader, ProductStatusBadge } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { categoryOptions, productOptions } from "@/lib/admin-options";
import { deleteProductAction, duplicateProductAction, saveProductAction } from "@/lib/actions/admin/products";
import { requirePagePermission } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { maxUploadBytes } from "@/lib/services/media";
import { getAdminProduct } from "@/lib/services/products";
import { countQuotesForProduct } from "@/lib/services/quotes";

export const metadata = { title: "Modifier le produit" };

const str = (v: { toString(): string } | null | undefined) => (v === null || v === undefined ? "" : v.toString());

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cree?: string }> }) {
  const user = await requirePagePermission("products:manage");
  const { id } = await params;
  const product = await getAdminProduct(id);
  if (!product) notFound();
  const [cats, products, quoteCount, { cree }] = await Promise.all([categoryOptions(), productOptions(product.id), countQuotesForProduct(product.id), searchParams]);
  return (
    <>
      <AdminHeader
        title={product.name}
        back={{ href: "/admin/produits", label: "Produits" }}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <ProductStatusBadge status={product.status} />
            {product.legacyId ? <span>Import WooCommerce #{product.legacyId} ({product.legacyStatus})</span> : null}
            <span>· présent dans {quoteCount} demande(s)</span>
          </span>
        }
        actions={
          <>
            {product.status === "PUBLISHED" ? (
              <ButtonLink href={`/produit/${product.slug}`} target="_blank" variant="ghost"><ExternalLink className="size-4" aria-hidden="true" /> Voir</ButtonLink>
            ) : null}
            <ActionButton action={duplicateProductAction.bind(null, product.id)} label="Dupliquer" />
            {can(user.role, "products:delete") ? (
              <ActionButton action={deleteProductAction.bind(null, product.id)} label="Supprimer" variant="danger" confirm="Supprimer définitivement ce produit ? Les demandes existantes conservent leur copie." />
            ) : null}
          </>
        }
      />
      {cree ? <p role="status" className="mb-6 rounded-2xl border border-success/30 bg-success/10 p-3 text-sm text-success">Produit créé. Ajoutez maintenant ses photos.</p> : null}
      <div className="space-y-6">
        <ImageManager
          productId={product.id}
          maxMb={Math.round(maxUploadBytes() / 1024 / 1024)}
          images={product.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt, status: i.status, sourceUrl: i.sourceUrl, error: i.error, width: i.width, height: i.height }))}
        />
        <ProductForm
          action={saveProductAction.bind(null, product.id)}
          categories={cats}
          productOptions={products}
          defaults={{
            name: product.name,
            slug: product.slug,
            reference: product.reference ?? "",
            shortDescription: product.shortDescription ?? "",
            description: product.description ?? "",
            additionalInfo: product.additionalInfo ?? "",
            priceAmount: str(product.priceAmount),
            salePriceAmount: str(product.salePriceAmount),
            priceUnit: product.priceUnit,
            priceNote: product.priceNote ?? "",
            depositAmount: str(product.depositAmount),
            status: product.status,
            isAvailable: product.isAvailable,
            isFeatured: product.isFeatured,
            stockQuantity: product.stockQuantity?.toString() ?? "",
            categoryId: product.categoryId ?? "",
            metaTitle: product.metaTitle ?? "",
            metaDescription: product.metaDescription ?? "",
            tags: product.tags.join(", "),
            relatedIds: product.related.map((r) => r.targetId),
          }}
        />
      </div>
    </>
  );
}
