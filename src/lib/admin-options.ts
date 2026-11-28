import "server-only";
import { getAdminCategoryTree, type CategoryNode } from "@/lib/services/categories";
import { listProductOptions } from "@/lib/services/products";

/** Liste à plat des catégories, indentée selon la profondeur (pour les <select>). */
export async function categoryOptions(): Promise<{ id: string; label: string }[]> {
  const out: { id: string; label: string }[] = [];
  const walk = (nodes: CategoryNode[], depth: number) => {
    for (const n of nodes) {
      out.push({ id: n.id, label: `${"— ".repeat(depth)}${n.name}${n.isVisible ? "" : " (masquée)"}` });
      walk(n.children, depth + 1);
    }
  };
  walk(await getAdminCategoryTree(), 0);
  return out;
}

export async function productOptions(excludeId?: string) {
  return (await listProductOptions())
    .filter((p) => p.id !== excludeId)
    .map((p) => ({ id: p.id, label: p.status === "PUBLISHED" ? p.name : `${p.name} (${p.status === "DRAFT" ? "brouillon" : "archivé"})` }));
}
