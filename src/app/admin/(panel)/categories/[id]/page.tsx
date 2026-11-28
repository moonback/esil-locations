import { notFound } from "next/navigation";
import { CategoryForm } from "@/components/admin/category-form";
import { ActionButton } from "@/components/admin/misc-actions";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { categoryOptions } from "@/lib/admin-options";
import { deleteCategoryAction, saveCategoryAction } from "@/lib/actions/admin/categories";
import { requirePagePermission } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

export const metadata = { title: "Modifier la catégorie" };

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePagePermission("categories:manage");
  const { id } = await params;
  const c = await prisma.category.findUnique({ where: { id }, include: { _count: { select: { products: true, children: true } } } });
  if (!c) notFound();
  const parents = (await categoryOptions()).filter((p) => p.id !== c.id);
  return (
    <>
      <AdminHeader
        title={c.name}
        back={{ href: "/admin/categories", label: "Catégories" }}
        description={`${c._count.products} produit(s) · ${c._count.children} sous-catégorie(s)${c.legacyPath ? ` · WooCommerce : ${c.legacyPath}` : ""}`}
        actions={
          <>
            <ButtonLink href={`/admin/produits?categorie=${c.id}`} variant="ghost">Voir les produits</ButtonLink>
            {can(user.role, "categories:delete") ? (
              <ActionButton action={deleteCategoryAction.bind(null, c.id)} label="Supprimer" variant="danger" confirm="Supprimer cette catégorie ? Ses produits deviendront sans catégorie et ses sous-catégories remonteront d'un niveau." />
            ) : null}
          </>
        }
      />
      <Panel>
        <CategoryForm
          action={saveCategoryAction.bind(null, c.id)}
          parents={parents}
          defaults={{ name: c.name, slug: c.slug, description: c.description ?? "", seoContent: c.seoContent ?? "", metaTitle: c.metaTitle ?? "", metaDescription: c.metaDescription ?? "", position: String(c.position), isVisible: c.isVisible, parentId: c.parentId ?? "" }}
        />
      </Panel>
    </>
  );
}
