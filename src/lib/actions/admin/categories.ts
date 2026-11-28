"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { audit } from "@/lib/services/audit";
import { createCategory, deleteCategory, reorderCategories, updateCategory } from "@/lib/services/categories";
import { invalidateRedirectCache } from "@/lib/services/redirects";
import { categorySchema } from "@/lib/validation/admin";
import { idSchema } from "@/lib/validation/common";
import { formDataToObject, guarded, zodFieldErrors, type ActionState } from "./helpers";

export async function saveCategoryAction(categoryId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("categories:manage", async (user) => {
    const parsed = categorySchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "Certains champs sont à corriger.", fieldErrors: zodFieldErrors(parsed.error) };
    if (categoryId) {
      idSchema.parse(categoryId);
      const c = await updateCategory(categoryId, parsed.data);
      invalidateRedirectCache();
      await audit({ userId: user.id, action: "category.update", entityType: "Category", entityId: c.id, details: { name: c.name } });
      revalidatePath("/", "layout");
      return { ok: true, message: "Catégorie enregistrée." };
    }
    const c = await createCategory(parsed.data);
    await audit({ userId: user.id, action: "category.create", entityType: "Category", entityId: c.id, details: { name: c.name } });
    revalidatePath("/", "layout");
    return { ok: true, message: `Catégorie « ${c.name} » créée.` };
  });
}

export async function deleteCategoryAction(categoryId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("categories:delete", async (user) => {
    idSchema.parse(categoryId);
    const res = await deleteCategory(categoryId);
    await audit({ userId: user.id, action: "category.delete", entityType: "Category", entityId: categoryId, details: res });
    revalidatePath("/", "layout");
    return { ok: true, message: `Catégorie supprimée${res.detachedProducts ? ` (${res.detachedProducts} produit(s) désormais sans catégorie)` : ""}.`, redirectTo: "/admin/categories" };
  });
}

export async function moveCategoryAction(categoryId: string, direction: "up" | "down", _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("categories:manage", async () => {
    idSchema.parse(categoryId);
    const current = await prisma.category.findUnique({ where: { id: categoryId }, select: { parentId: true } });
    if (!current) return { ok: false, message: "Catégorie introuvable." };
    const siblings = await prisma.category.findMany({ where: { parentId: current.parentId }, orderBy: [{ position: "asc" }, { name: "asc" }], select: { id: true } });
    const ids = siblings.map((s) => s.id);
    const i = ids.indexOf(categoryId);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return { ok: true, message: null };
    [ids[i], ids[j]] = [ids[j] as string, ids[i] as string];
    await reorderCategories(ids);
    revalidatePath("/", "layout");
    return { ok: true, message: null };
  });
}
