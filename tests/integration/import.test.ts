import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { createImportJob, executeImport, processPendingImages } from "@/lib/services/import/execute";
import { DEFAULT_IMPORT_OPTIONS } from "@/lib/services/import/plan";
import { resetDatabase, seedUser } from "../support/db";

const csv = readFileSync(path.join(__dirname, "../fixtures/woocommerce-sample.csv"), "utf8");

async function seedRoots() {
  const roots = [
    ["Sonorisation", "sonorisation"], ["Éclairage", "eclairage"], ["Jeux et bornes d'arcade", "jeux-et-bornes-darcade"],
    ["Packs et formules", "packs-et-formules"], ["Autres équipements", "autres-equipements"],
  ];
  for (const [name, slug] of roots) await prisma.category.create({ data: { name: name as string, slug: slug as string } });
}

describe("import WooCommerce (base réelle)", () => {
  beforeEach(async () => {
    await resetDatabase();
    await seedRoots();
  });

  it("importe en brouillon avec catégories, tarifs, images en attente et associations", async () => {
    const admin = await seedUser("ADMIN");
    const { job } = await createImportJob("export.csv", csv, admin.id);
    const result = await executeImport(job.id, DEFAULT_IMPORT_OPTIONS, admin.id);

    expect(result.job).toMatchObject({ status: "COMPLETED", createdCount: 8, skippedCount: 2, errorCount: 0 });
    expect(await prisma.product.count({ where: { status: "DRAFT" } })).toBe(8);

    const micro = await prisma.product.findUniqueOrThrow({ where: { legacyId: "178" }, include: { category: { include: { parent: true } }, images: true } });
    expect(micro.priceAmount?.toString()).toBe("10");
    expect(micro.category?.name).toBe("Micro filaire");
    expect(micro.category?.parent?.name).toBe("Micro");
    expect(micro.images.every((i) => i.status === "PENDING" && i.sourceUrl?.startsWith("https://esil-locations.com/"))).toBe(true);
    expect(micro.legacyStatus).toBe("publié · visible");
    expect(micro.description).not.toMatch(/style=|<script/);

    const pack = await prisma.product.findUniqueOrThrow({ where: { legacyId: "457" } });
    expect([pack.priceAmount?.toString(), pack.salePriceAmount?.toString(), pack.effectivePrice?.toString()]).toEqual(["221", "99", "99"]);

    const arcade = await prisma.product.findUniqueOrThrow({ where: { legacyId: "5280" } });
    expect(arcade.priceNote).toBe("Tarif HT");

    const video = await prisma.product.findUniqueOrThrow({ where: { legacyId: "241" }, include: { related: { include: { target: true } } } });
    expect(video.related.map((r) => r.target.legacyId)).toEqual(["791"]);

    expect(await prisma.product.findUnique({ where: { legacyId: "857" } })).toBeNull();
  });

  it("ne crée pas de doublon lors d'un second import et met à jour sur demande", async () => {
    const admin = await seedUser("ADMIN");
    const first = await createImportJob("a.csv", csv, admin.id);
    await executeImport(first.job.id, DEFAULT_IMPORT_OPTIONS, admin.id);
    await prisma.product.update({ where: { legacyId: "178" }, data: { name: "Nom modifié à la main" } });

    const second = await createImportJob("b.csv", csv, admin.id);
    const r2 = await executeImport(second.job.id, DEFAULT_IMPORT_OPTIONS, admin.id);
    expect(r2.job).toMatchObject({ createdCount: 0, skippedCount: 10 });
    expect((await prisma.product.findUniqueOrThrow({ where: { legacyId: "178" } })).name).toBe("Nom modifié à la main");

    const third = await createImportJob("c.csv", csv, admin.id);
    const r3 = await executeImport(third.job.id, { ...DEFAULT_IMPORT_OPTIONS, duplicateMode: "update" }, admin.id);
    expect(r3.job.updatedCount).toBe(8);
    expect(await prisma.product.count()).toBe(8);
    expect(await prisma.productImage.count({ where: { product: { legacyId: "178" } } })).toBe(
      (await prisma.productImage.findMany({ where: { product: { legacyId: "178" } }, distinct: ["sourceUrl"] })).length,
    );
    await expect(executeImport(third.job.id, DEFAULT_IMPORT_OPTIONS, admin.id)).rejects.toThrow(/déjà été exécuté/);
  });

  it("télécharge les images en attente via un fetch contrôlé", async () => {
    const admin = await seedUser("ADMIN");
    const { job } = await createImportJob("a.csv", csv, admin.id);
    await executeImport(job.id, DEFAULT_IMPORT_OPTIONS, admin.id);
    const sharp = (await import("sharp")).default;
    const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#635bff" } }).png().toBuffer();
    const fakeFetch = (async (url: string | URL | Request) => {
      if (String(url).includes("micro-shure-sm-58")) return new Response("nope", { status: 404 });
      return new Response(png, { status: 200, headers: { "content-type": "image/png" } });
    }) as typeof fetch;
    const r = await processPendingImages(5, fakeFetch);
    expect(r.ok + r.failed).toBe(5);
    const ready = await prisma.productImage.findFirstOrThrow({ where: { status: "READY" } });
    expect(ready).toMatchObject({ mimeType: "image/webp", width: 40, height: 30 });
    expect(ready.url).toMatch(/^\/media\/products\/\d{4}\/\d{2}\/[a-f0-9]{24}\.webp$/);
  });
});
