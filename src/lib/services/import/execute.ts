import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db/prisma";
import { type Prisma } from "@/generated/prisma/client";
import { slugify } from "@/lib/utils/text";
import { stripTags } from "@/lib/security/sanitize";
import { computeEffectivePrice, computeSearchText } from "@/lib/services/products";
import { uniqueSlug } from "@/lib/services/slug";
import { downloadRemoteImage, isAllowedRemoteUrl, maxUploadBytes, processAndStoreImage } from "@/lib/services/media";
import { parseCsv } from "./csv";
import { convertWooContent, detectPriceNote } from "./content";
import { buildImportPlan, type ImportOptions, type ImportPlan, type PlannedRow } from "./plan";
import { mapColumns, toWooRow, type ColumnMapping, type WooRow } from "./woocommerce";

export const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

function importDir(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./storage/uploads", "..", "imports");
}

function jobFile(jobId: string): string {
  if (!/^[a-z0-9]+$/i.test(jobId)) throw new Error("Identifiant d'import invalide");
  return path.join(importDir(), `${jobId}.csv`);
}

export type AnalyzedCsv = { mapping: ColumnMapping; rows: WooRow[]; parseErrors: { row: number; message: string }[]; delimiter: string };

export function analyzeCsvText(text: string): AnalyzedCsv {
  const parsed = parseCsv(text);
  const mapping = mapColumns(parsed.headers);
  const rows = mapping.missingRequired.length ? [] : parsed.rows.map((raw, index) => toWooRow(raw, mapping, index + 2));
  return { mapping, rows, parseErrors: parsed.errors, delimiter: parsed.delimiter };
}

async function loadContext() {
  const [categories, products] = await Promise.all([
    prisma.category.findMany({ select: { id: true, name: true, slug: true, legacyPath: true, parentId: true } }),
    prisma.product.findMany({ select: { id: true, legacyId: true, reference: true, name: true } }),
  ]);
  return { categories, products };
}

/** Étape 1 : enregistre le fichier et crée un import en prévisualisation. */
export async function createImportJob(fileName: string, text: string, userId: string) {
  const analyzed = analyzeCsvText(text);
  const job = await prisma.importJob.create({
    data: { fileName: fileName.slice(0, 200), status: "PREVIEW", totalRows: analyzed.rows.length, userId },
  });
  await mkdir(/*turbopackIgnore: true*/ importDir(), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ jobFile(job.id), text, "utf8");
  return { job, analyzed };
}

export async function readImportText(jobId: string): Promise<string> {
  return readFile(/*turbopackIgnore: true*/ jobFile(jobId), "utf8");
}

/** Étape 2 : prévisualisation (recalculée à chaque changement d'option). */
export async function previewImport(jobId: string, options: ImportOptions): Promise<{ analyzed: AnalyzedCsv; plan: ImportPlan }> {
  const analyzed = analyzeCsvText(await readImportText(jobId));
  const plan = buildImportPlan(analyzed.rows, await loadContext(), options);
  return { analyzed, plan };
}

type RowReport = { line: number; legacyId: string; name: string; action: string; productId?: string; messages: string[] };

/** Crée (ou retrouve) la catégorie racine puis la chaîne de sous-catégories. */
async function resolveCategory(planned: PlannedRow, cache: Map<string, string>): Promise<string | null> {
  if (!planned.category) return null;
  const { rootId, chain, legacyPath } = planned.category;
  let parentId = rootId;
  const segments = legacyPath.split(" > ");
  // Préfixe WooCommerce correspondant au début de la chaîne (pour un legacyPath stable par niveau)
  const offset = segments.length - chain.length;
  for (let i = 0; i < chain.length; i += 1) {
    const name = chain[i] as string;
    const levelPath = segments.slice(0, offset + i + 1).join(" > ");
    const cacheKey = `${parentId ?? "root"}|${levelPath}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      parentId = cached;
      continue;
    }
    const existing = await prisma.category.findUnique({ where: { legacyPath: levelPath }, select: { id: true } });
    if (existing) {
      parentId = existing.id;
    } else {
      const slugBase = parentId ? `${name}` : name;
      const slug = await uniqueSlug(slugBase, async (s) => Boolean(await prisma.category.findUnique({ where: { slug: s } })));
      const created = await prisma.category.create({
        data: { name: stripTags(name), slug, legacyPath: levelPath, legacySlug: slugify(name), parentId, position: 100 + i, isVisible: true },
        select: { id: true },
      });
      parentId = created.id;
    }
    cache.set(cacheKey, parentId);
  }
  return parentId;
}

function additionalInfoFromDimensions(r: WooRow): string | null {
  const d = r.dimensions;
  const items: string[] = [];
  if (d.weight) items.push(`<li><strong>Poids :</strong> ${stripTags(d.weight)} kg</li>`);
  const dims = [d.length, d.width, d.height].filter(Boolean);
  if (dims.length === 3) items.push(`<li><strong>Dimensions (L × l × h) :</strong> ${dims.map((x) => stripTags(x as string)).join(" × ")} cm</li>`);
  return items.length ? `<ul>${items.join("")}</ul>` : null;
}

/** Étape 3 : exécution. Chaque produit est traité indépendamment ; le rapport détaille chaque ligne. */
export async function executeImport(jobId: string, options: ImportOptions, _userId: string) {
  const job = await prisma.importJob.findUnique({ where: { id: jobId } });
  if (!job) throw new Error("Import introuvable.");
  if (job.status !== "PREVIEW") throw new Error("Cet import a déjà été exécuté.");

  const { analyzed, plan } = await previewImport(jobId, options);
  const rowsByLine = new Map(analyzed.rows.map((r) => [r.line, r]));
  const boilerplate = new Set(options.removeBoilerplate);
  const categoryCache = new Map<string, string>();
  const report: RowReport[] = [];
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let errors = 0;

  for (const planned of plan.rows) {
    const source = rowsByLine.get(planned.line);
    const base = { line: planned.line, legacyId: planned.legacyId, name: planned.name };
    if (!source || planned.action === "skip" || planned.action === "error") {
      if (planned.action === "error") errors += 1;
      else skipped += 1;
      report.push({ ...base, action: planned.action, messages: planned.reasons });
      continue;
    }
    try {
      const categoryId = await resolveCategory(planned, categoryCache);
      const category = categoryId ? await prisma.category.findUnique({ where: { id: categoryId }, select: { name: true } }) : null;
      const shortDescription = convertWooContent(source.shortDescription, { boilerplate }) || null;
      const description = convertWooContent(source.description, { boilerplate }) || null;
      const reference = source.sku ?? (options.generateReference ? `WC-${source.legacyId}` : null);
      const referenceTaken = reference
        ? await prisma.product.findFirst({ where: { reference, NOT: { legacyId: source.legacyId } }, select: { id: true } })
        : null;
      const data = {
        name: stripTags(source.name),
        reference: referenceTaken ? null : reference,
        shortDescription,
        description,
        additionalInfo: additionalInfoFromDimensions(source),
        priceAmount: planned.regularPrice,
        salePriceAmount: planned.salePrice,
        effectivePrice: computeEffectivePrice(planned.regularPrice, planned.salePrice),
        priceUnit: options.priceUnit,
        priceNote: detectPriceNote(source.shortDescription, source.description),
        isFeatured: source.featured,
        isAvailable: source.inStock !== false,
        categoryId,
        tags: source.tags.map((t) => stripTags(t)).filter(Boolean),
        legacyId: source.legacyId,
        legacySlug: source.slug ?? slugify(source.name),
        legacyStatus: planned.legacyStatus,
        searchText: computeSearchText({ name: source.name, reference, shortDescription, tags: source.tags, categoryName: category?.name }),
      } satisfies Prisma.ProductUncheckedUpdateInput;

      let productId: string;
      const messages = [...planned.warnings];
      if (referenceTaken) messages.push(`Référence ${reference} déjà utilisée : non reprise`);
      if (planned.action === "update" && planned.existingId) {
        await prisma.product.update({ where: { id: planned.existingId }, data });
        productId = planned.existingId;
        updated += 1;
      } else {
        const slug = await uniqueSlug(source.slug ?? source.name, async (s) => Boolean(await prisma.product.findUnique({ where: { slug: s } })));
        const product = await prisma.product.create({
          data: { ...data, slug, status: planned.status, publishedAt: planned.status === "PUBLISHED" ? new Date() : null },
          select: { id: true },
        });
        productId = product.id;
        created += 1;
      }

      if (options.importImages && source.images.length) {
        const existing = await prisma.productImage.findMany({ where: { productId }, select: { sourceUrl: true, position: true } });
        const known = new Set(existing.map((e) => e.sourceUrl));
        let position = existing.reduce((m, e) => Math.max(m, e.position + 1), 0);
        const toCreate = source.images
          .filter((url) => !known.has(url))
          .map((url) => {
            const allowed = isAllowedRemoteUrl(url);
            return {
              productId,
              sourceUrl: url,
              alt: stripTags(source.name).slice(0, 200),
              position: position++,
              status: allowed ? ("PENDING" as const) : ("FAILED" as const),
              error: allowed ? null : "Hôte non autorisé (IMPORT_IMAGE_ALLOWED_HOSTS)",
            };
          });
        if (toCreate.length) await prisma.productImage.createMany({ data: toCreate });
      }
      report.push({ ...base, action: planned.action, productId, messages });
    } catch (error) {
      errors += 1;
      report.push({ ...base, action: "error", messages: [error instanceof Error ? error.message : "Erreur inconnue"] });
    }
  }

  // Produits associés (produits suggérés + ventes croisées), une fois tous les produits créés.
  const legacyIds = analyzed.rows.flatMap((r) => [r.legacyId, ...r.relatedLegacyIds]);
  const idByLegacy = new Map(
    (await prisma.product.findMany({ where: { legacyId: { in: legacyIds } }, select: { id: true, legacyId: true } })).map((p) => [p.legacyId as string, p.id]),
  );
  let relations = 0;
  for (const r of analyzed.rows) {
    const sourceId = idByLegacy.get(r.legacyId);
    const processed = report.find((x) => x.line === r.line && (x.action === "create" || x.action === "update"));
    if (!sourceId || !processed || !r.relatedLegacyIds.length) continue;
    const targets = r.relatedLegacyIds.map((l) => idByLegacy.get(l)).filter((id): id is string => Boolean(id) && id !== sourceId).slice(0, 12);
    if (!targets.length) continue;
    await prisma.productRelation.deleteMany({ where: { sourceId } });
    await prisma.productRelation.createMany({ data: targets.map((targetId, position) => ({ sourceId, targetId, position })), skipDuplicates: true });
    relations += targets.length;
  }

  const result = await prisma.importJob.update({
    where: { id: jobId },
    data: {
      status: "COMPLETED",
      createdCount: created,
      updatedCount: updated,
      skippedCount: skipped,
      errorCount: errors,
      completedAt: new Date(),
      options: options as unknown as Prisma.InputJsonValue,
      report: { rows: report, relations, categoriesCreated: categoryCache.size } as unknown as Prisma.InputJsonValue,
    },
  });
  return { job: result, report, relations };
}

/** Télécharge un lot d'images en attente (à relancer jusqu'à épuisement). */
export async function processPendingImages(limit = 15, fetchImpl: typeof fetch = fetch) {
  const pending = await prisma.productImage.findMany({
    where: { status: "PENDING", sourceUrl: { not: null } },
    orderBy: [{ productId: "asc" }, { position: "asc" }],
    take: limit,
  });
  let ok = 0;
  let failed = 0;
  for (const img of pending) {
    try {
      const buffer = await downloadRemoteImage(img.sourceUrl as string, fetchImpl);
      const stored = await processAndStoreImage(buffer, "products", maxUploadBytes() * 2);
      await prisma.productImage.update({
        where: { id: img.id },
        data: { status: "READY", url: stored.url, storageKey: stored.storageKey, width: stored.width, height: stored.height, mimeType: stored.mimeType, sizeBytes: stored.sizeBytes, error: null },
      });
      ok += 1;
    } catch (error) {
      await prisma.productImage.update({
        where: { id: img.id },
        data: { status: "FAILED", error: (error instanceof Error ? error.message : "Erreur").slice(0, 300) },
      });
      failed += 1;
    }
  }
  const remaining = await prisma.productImage.count({ where: { status: "PENDING" } });
  return { ok, failed, remaining };
}

/** Remet en attente les images en échec (ex. après ouverture de l'accès réseau). */
export async function retryFailedImages() {
  return prisma.productImage.updateMany({ where: { status: "FAILED", sourceUrl: { not: null } }, data: { status: "PENDING", error: null } });
}
