import Link from "next/link";
import { ArrowDown, ArrowUp, EyeOff } from "lucide-react";
import { CategoryForm } from "@/components/admin/category-form";
import { CategoryMoveButton } from "@/components/admin/category-move";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { categoryOptions } from "@/lib/admin-options";
import { saveCategoryAction } from "@/lib/actions/admin/categories";
import { requirePagePermission } from "@/lib/auth/guards";
import { getAdminCategoryTree, type CategoryNode } from "@/lib/services/categories";

export const metadata = { title: "Catégories" };

function Tree({ nodes, depth = 0 }: { nodes: CategoryNode[]; depth?: number }) {
  return (
    <ul className={depth ? "ml-4 border-l border-violet/20 pl-4 sm:ml-5 sm:pl-5" : "space-y-1"}>
      {nodes.map((n, i) => (
        <li key={n.id} className="group py-1">
          <div className="flex items-center gap-2 rounded-xl border border-transparent px-2 py-2 transition-colors hover:border-white/8 hover:bg-white/[0.035]">
            <div className="flex gap-0.5">
              <CategoryMoveButton id={n.id} direction="up" disabled={i === 0}><ArrowUp className="size-3.5" /></CategoryMoveButton>
              <CategoryMoveButton id={n.id} direction="down" disabled={i === nodes.length - 1}><ArrowDown className="size-3.5" /></CategoryMoveButton>
            </div>
            <Link href={`/admin/categories/${n.id}`} className={depth ? "text-sm hover:text-lime" : "font-semibold hover:text-lime"}>{n.name}</Link>
            {!n.isVisible ? <EyeOff className="size-3.5 text-muted" aria-label="Masquée" /> : null}
            <span className="hidden text-xs text-muted sm:inline">/{n.slug}</span>
            <span className="ml-auto rounded-full bg-white/[0.045] px-2.5 py-1 text-[0.68rem] font-semibold tabular-nums text-muted">{n.productCount} publié(s)</span>
          </div>
          {n.children.length ? <Tree nodes={n.children} depth={depth + 1} /> : null}
        </li>
      ))}
    </ul>
  );
}

export default async function CategoriesPage() {
  await requirePagePermission("categories:manage");
  const [tree, parents] = await Promise.all([getAdminCategoryTree(), categoryOptions()]);
  return (
    <>
      <AdminHeader title="Catégories" description="Organisation du catalogue. L'ordre et la visibilité s'appliquent au menu et aux pages publiques." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Arborescence" className="xl:col-span-2">
          {tree.length ? <Tree nodes={tree} /> : <p className="text-sm text-muted">Aucune catégorie.</p>}
        </Panel>
        <Panel title="Nouvelle catégorie">
          <CategoryForm compact action={saveCategoryAction.bind(null, null)} parents={parents} defaults={{ name: "", slug: "", description: "", seoContent: "", metaTitle: "", metaDescription: "", position: "100", isVisible: true, parentId: "" }} />
        </Panel>
      </div>
    </>
  );
}
