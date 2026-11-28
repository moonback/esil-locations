/**
 * Import WooCommerce en ligne de commande (alternative au back-office).
 *
 *   npm run import:woocommerce -- --file=export.csv                 # prévisualisation seule
 *   npm run import:woocommerce -- --file=export.csv --execute       # import en brouillon
 *   options : --status=keep  --duplicates=update  --unit=PER_WEEKEND  --no-subcategories
 *             --no-images  --generate-reference  --strip-boilerplate
 *   npm run import:images                                           # télécharge les images en attente
 */
import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PRICE_UNITS, type PriceUnitKey } from "@/config/business";
import { prisma } from "@/lib/db/prisma";
import { createImportJob, executeImport, previewImport, processPendingImages } from "@/lib/services/import/execute";
import { DEFAULT_IMPORT_OPTIONS, type ImportOptions } from "@/lib/services/import/plan";

const has = (flag: string) => process.argv.includes(`--${flag}`);
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");

async function images() {
  for (;;) {
    const r = await processPendingImages(20);
    console.log(`Images : ${r.ok} ok, ${r.failed} en échec, ${r.remaining} restantes`);
    if (r.remaining === 0 || r.ok + r.failed === 0) break;
  }
}

async function main() {
  if (has("images")) return images();
  const file = arg("file");
  if (!file) throw new Error("--file=chemin/vers/export.csv requis");
  const text = await readFile(path.resolve(file), "utf8");
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN", isActive: true }, orderBy: { createdAt: "asc" } });
  if (!admin) throw new Error("Aucun administrateur : lancez d'abord npm run db:seed");

  const unit = arg("unit") as PriceUnitKey | undefined;
  const { job, analyzed } = await createImportJob(path.basename(file), text, admin.id);
  if (analyzed.mapping.missingRequired.length) throw new Error(`Colonnes manquantes : ${analyzed.mapping.missingRequired.join(", ")}`);

  let options: ImportOptions = {
    ...DEFAULT_IMPORT_OPTIONS,
    statusMode: arg("status") === "keep" ? "keep" : "draft",
    duplicateMode: arg("duplicates") === "update" ? "update" : "skip",
    priceUnit: unit && PRICE_UNITS.includes(unit) ? unit : "FLAT",
    keepSubcategories: !has("no-subcategories"),
    importImages: !has("no-images"),
    generateReference: has("generate-reference"),
  };
  let { plan } = await previewImport(job.id, options);
  if (has("strip-boilerplate")) {
    options = { ...options, removeBoilerplate: plan.boilerplate.map((b) => b.key) };
    ({ plan } = await previewImport(job.id, options));
  }

  console.log(`Fichier : ${analyzed.rows.length} lignes, séparateur « ${analyzed.delimiter} », ${analyzed.parseErrors.length} erreur(s) de format`);
  console.log("Résumé :", plan.summary);
  console.log("Catégories principales :");
  for (const t of plan.topLevelCategories) console.log(`  ${t.name} (${t.productCount}) → ${t.targetId}`);
  console.log(`Blocs répétés détectés : ${plan.boilerplate.length}`);
  for (const b of plan.boilerplate.slice(0, 10)) console.log(`  [${b.count}] ${b.sample}`);
  for (const r of plan.rows.filter((x) => x.action === "skip" || x.action === "error")) console.log(`  L${r.line} ${r.action} #${r.legacyId} ${r.name} : ${r.reasons.join(" ; ")}`);

  if (!has("execute")) {
    console.log("\nPrévisualisation uniquement. Ajoutez --execute pour importer.");
    return;
  }
  const result = await executeImport(job.id, options, admin.id);
  console.log(`\n✔ Import terminé : ${result.job.createdCount} créés, ${result.job.updatedCount} mis à jour, ${result.job.skippedCount} ignorés, ${result.job.errorCount} erreurs, ${result.relations} associations.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
