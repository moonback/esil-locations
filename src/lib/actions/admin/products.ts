"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { audit } from "@/lib/services/audit";
import { MediaError, deleteStoredFile, storeUploadedFile } from "@/lib/services/media";
import { createProduct, deleteProduct, duplicateProduct, reorderProductImages, setProductsStatus, updateProduct } from "@/lib/services/products";
import { productSchema } from "@/lib/validation/admin";
import { idSchema } from "@/lib/validation/common";
import { formDataToObject, guarded, zodFieldErrors, type ActionState } from "./helpers";

function refreshPublic() {
  revalidatePath("/", "layout");
}

export async function saveProductAction(productId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("products:manage", async (user) => {
    const parsed = productSchema.safeParse(formDataToObject(formData, ["relatedIds"]));
    if (!parsed.success) return { ok: false, message: "Certains champs sont à corriger.", fieldErrors: zodFieldErrors(parsed.error) };
    if (productId) {
      idSchema.parse(productId);
      const p = await updateProduct(productId, parsed.data);
      await audit({ userId: user.id, action: "product.update", entityType: "Product", entityId: p.id, details: { name: p.name, status: p.status } });
      refreshPublic();
      return { ok: true, message: "Produit enregistré." };
    }
    const p = await createProduct(parsed.data);
    await audit({ userId: user.id, action: "product.create", entityType: "Product", entityId: p.id, details: { name: p.name } });
    refreshPublic();
    return { ok: true, message: "Produit créé.", redirectTo: `/admin/produits/${p.id}?cree=1` };
  });
}

export async function deleteProductAction(productId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("products:delete", async (user) => {
    idSchema.parse(productId);
    const p = await deleteProduct(productId);
    await Promise.all(p.images.map((i) => deleteStoredFile(i.storageKey)));
    await audit({ userId: user.id, action: "product.delete", entityType: "Product", entityId: productId, details: { name: p.name } });
    refreshPublic();
    return { ok: true, message: "Produit supprimé.", redirectTo: "/admin/produits" };
  });
}

export async function duplicateProductAction(productId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("products:manage", async (user) => {
    idSchema.parse(productId);
    const copy = await duplicateProduct(productId);
    await audit({ userId: user.id, action: "product.duplicate", entityType: "Product", entityId: copy.id, details: { from: productId } });
    return { ok: true, message: "Copie créée (brouillon).", redirectTo: `/admin/produits/${copy.id}` };
  });
}

const bulkSchema = z.object({
  ids: z.array(idSchema).min(1, "Sélectionnez au moins un produit").max(500),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});

export async function bulkStatusAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("products:manage", async (user) => {
    const parsed = bulkSchema.safeParse(formDataToObject(formData, ["ids"]));
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Sélection invalide." };
    const res = await setProductsStatus(parsed.data.ids, parsed.data.status);
    await audit({ userId: user.id, action: "product.bulkStatus", entityType: "Product", details: { count: res.count, status: parsed.data.status } });
    refreshPublic();
    return { ok: true, message: `${res.count} produit(s) mis à jour.` };
  });
}

/** Publie tous les brouillons importés qui étaient publics sur l'ancien site. */
export async function publishLegacyPublicAction(_prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("products:manage", async (user) => {
    const ids = (
      await prisma.product.findMany({ where: { status: "DRAFT", legacyStatus: { startsWith: "publié · " }, NOT: { legacyStatus: "publié · masqué" } }, select: { id: true } })
    ).map((p) => p.id);
    if (!ids.length) return { ok: true, message: "Aucun brouillon importé à publier." };
    const res = await setProductsStatus(ids, "PUBLISHED");
    await audit({ userId: user.id, action: "product.publishLegacy", entityType: "Product", details: { count: res.count } });
    refreshPublic();
    return { ok: true, message: `${res.count} produit(s) publiés.` };
  });
}

// --- Images -------------------------------------------------------------------

const MAX_FILES = 20;

export async function uploadImagesAction(productId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("products:manage", async (user) => {
    idSchema.parse(productId);
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true, name: true } });
    if (!product) return { ok: false, message: "Produit introuvable." };
    const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) return { ok: false, message: "Choisissez au moins une image." };
    if (files.length > MAX_FILES) return { ok: false, message: `${MAX_FILES} images maximum par envoi.` };
    const last = await prisma.productImage.aggregate({ where: { productId }, _max: { position: true } });
    let position = (last._max.position ?? -1) + 1;
    const errors: string[] = [];
    let added = 0;
    for (const file of files) {
      try {
        const stored = await storeUploadedFile(file);
        await prisma.productImage.create({
          data: { productId, ...stored, alt: product.name.slice(0, 200), position: position++, status: "READY" },
        });
        added += 1;
      } catch (error) {
        errors.push(error instanceof MediaError ? error.message : `« ${file.name} » : échec du traitement.`);
      }
    }
    await audit({ userId: user.id, action: "product.images.upload", entityType: "Product", entityId: productId, details: { added, errors: errors.length } });
    refreshPublic();
    if (errors.length) return { ok: added > 0, message: `${added} image(s) ajoutée(s). ${errors.join(" ")}` };
    return { ok: true, message: `${added} image(s) ajoutée(s).` };
  });
}

export async function deleteImageAction(imageId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("products:manage", async (user) => {
    idSchema.parse(imageId);
    const img = await prisma.productImage.delete({ where: { id: imageId } });
    await deleteStoredFile(img.storageKey);
    await audit({ userId: user.id, action: "product.images.delete", entityType: "Product", entityId: img.productId });
    refreshPublic();
    return { ok: true, message: "Image supprimée." };
  });
}

export async function moveImageAction(productId: string, imageId: string, direction: "up" | "down", _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("products:manage", async () => {
    idSchema.parse(productId);
    const images = await prisma.productImage.findMany({ where: { productId }, orderBy: { position: "asc" }, select: { id: true } });
    const ids = images.map((i) => i.id);
    const index = ids.indexOf(imageId);
    const target = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= ids.length) return { ok: true, message: null };
    [ids[index], ids[target]] = [ids[target] as string, ids[index] as string];
    await reorderProductImages(productId, ids);
    refreshPublic();
    return { ok: true, message: "Ordre mis à jour." };
  });
}

export async function updateImageAltAction(imageId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("products:manage", async () => {
    idSchema.parse(imageId);
    const alt = z.string().trim().max(200).parse(formData.get("alt") ?? "");
    await prisma.productImage.update({ where: { id: imageId }, data: { alt } });
    refreshPublic();
    return { ok: true, message: "Texte alternatif enregistré." };
  });
}
