import { AdminHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import { categoryOptions, productOptions } from "@/lib/admin-options";
import { saveProductAction } from "@/lib/actions/admin/products";
import { requirePagePermission } from "@/lib/auth/guards";

export const metadata = { title: "Nouveau produit" };

export default async function NewProductPage() {
  await requirePagePermission("products:manage");
  const [cats, products] = await Promise.all([categoryOptions(), productOptions()]);
  return (
    <>
      <AdminHeader title="Nouveau produit" back={{ href: "/admin/produits", label: "Produits" }} description="Les images s'ajoutent après le premier enregistrement." />
      <ProductForm
        action={saveProductAction.bind(null, null)}
        categories={cats}
        productOptions={products}
        defaults={{ name: "", slug: "", reference: "", shortDescription: "", description: "", additionalInfo: "", priceAmount: "", salePriceAmount: "", priceUnit: "FLAT", priceNote: "", depositAmount: "", status: "DRAFT", isAvailable: true, isFeatured: false, stockQuantity: "", categoryId: "", metaTitle: "", metaDescription: "", tags: "", relatedIds: [] }}
      />
    </>
  );
}
