"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@/lib/services/audit";
import { MAX_IMPORT_BYTES, createImportJob, executeImport, processPendingImages, retryFailedImages } from "@/lib/services/import/execute";
import { parseImportOptions } from "@/lib/services/import/options";
import { idSchema } from "@/lib/validation/common";
import { guarded, type ActionState } from "./helpers";

export async function uploadImportFileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("import:run", async (user) => {
    const file = formData.get("file");
    if (!(file instanceof File) || !file.size) return { ok: false, message: "Choisissez le fichier CSV exporté depuis WooCommerce." };
    if (file.size > MAX_IMPORT_BYTES) return { ok: false, message: "Fichier trop volumineux (20 Mo max)." };
    if (!/\.csv$/i.test(file.name) && !["text/csv", "application/vnd.ms-excel", "text/plain", ""].includes(file.type)) {
      return { ok: false, message: "Le fichier doit être au format CSV." };
    }
    const text = new TextDecoder("utf-8", { fatal: false }).decode(await file.arrayBuffer());
    if (text.includes("\u0000")) return { ok: false, message: "Ce fichier n'est pas un CSV texte." };
    const { job, analyzed } = await createImportJob(file.name, text, user.id);
    if (analyzed.mapping.missingRequired.length) {
      return { ok: false, message: `Colonnes obligatoires absentes : ${analyzed.mapping.missingRequired.join(", ")}. Utilisez l'export natif WooCommerce (Produits > Exporter).` };
    }
    await audit({ userId: user.id, action: "import.upload", entityType: "ImportJob", entityId: job.id, details: { file: file.name, rows: analyzed.rows.length } });
    return { ok: true, message: "Fichier analysé.", redirectTo: `/admin/import/${job.id}` };
  });
}

export async function runImportAction(jobId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("import:run", async (user) => {
    idSchema.parse(jobId);
    const raw: Record<string, string[]> = {};
    for (const [k, v] of formData.entries()) if (typeof v === "string" && !k.startsWith("$ACTION")) (raw[k] ??= []).push(v);
    const options = parseImportOptions(raw);
    const result = await executeImport(jobId, options, user.id);
    await audit({ userId: user.id, action: "import.run", entityType: "ImportJob", entityId: jobId, details: { created: result.job.createdCount, updated: result.job.updatedCount, errors: result.job.errorCount } });
    revalidatePath("/", "layout");
    return { ok: true, message: "Import terminé.", redirectTo: `/admin/import/${jobId}` };
  });
}

const batchSchema = z.coerce.number().int().min(1).max(30);

export type ImageBatchResult = { ok: boolean; processed: number; failed: number; remaining: number; message?: string };

export async function processImageBatchAction(size: number): Promise<ImageBatchResult> {
  const result = await guarded("import:run", async () => {
    const r = await processPendingImages(batchSchema.parse(size));
    return { ok: true, message: JSON.stringify(r) };
  });
  if (!result.ok || !result.message) return { ok: false, processed: 0, failed: 0, remaining: 0, message: result.message ?? "Erreur" };
  const r = JSON.parse(result.message) as { ok: number; failed: number; remaining: number };
  if (r.ok) revalidatePath("/", "layout");
  return { ok: true, processed: r.ok, failed: r.failed, remaining: r.remaining };
}

export async function retryFailedImagesAction(_prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("import:run", async () => {
    const r = await retryFailedImages();
    return { ok: true, message: `${r.count} image(s) remise(s) en attente.` };
  });
}
