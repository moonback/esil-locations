import "server-only";
import { prisma } from "@/lib/db/prisma";
import { slugify } from "@/lib/utils/text";
import { normalizePath } from "./redirects";

import { type RedirectProposal } from "./redirect-mapping-types";
export type { RedirectProposal };

const STATIC_MAP: Record<string, string> = {
  "/": "/",
  "/boutique": "/catalogue",
  "/shop": "/catalogue",
  "/panier": "/panier",
  "/cart": "/panier",
  "/contact": "/contact",
  "/nous-contacter": "/contact",
  "/a-propos": "/a-propos",
  "/qui-sommes-nous": "/a-propos",
  "/mentions-legales": "/mentions-legales",
  "/politique-de-confidentialite": "/politique-de-confidentialite",
  "/cgv": "/conditions-generales-de-location",
  "/cgl": "/conditions-generales-de-location",
  "/conditions-generales-de-vente": "/conditions-generales-de-location",
  "/devis": "/devis",
  "/demande-de-devis": "/devis",
};

function toPath(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  try {
    const url = /^https?:\/\//i.test(v) ? new URL(v) : new URL(v.startsWith("/") ? v : `/${v}`, "http://x");
    return normalizePath(url.pathname);
  } catch {
    return null;
  }
}

/**
 * Plan de correspondance : pour chaque ancienne URL, propose la nouvelle URL
 * (produit, catégorie ou page) à partir du dernier segment du chemin.
 */
export async function proposeRedirects(inputs: string[]): Promise<RedirectProposal[]> {
  const [products, categories, pages, existing] = await Promise.all([
    prisma.product.findMany({ where: { status: { not: "ARCHIVED" } }, select: { slug: true, legacySlug: true } }),
    prisma.category.findMany({ select: { slug: true, legacySlug: true } }),
    prisma.page.findMany({ select: { slug: true } }),
    prisma.redirect.findMany({ select: { fromPath: true } }),
  ]);
  const productBySlug = new Map<string, string>();
  for (const p of products) {
    productBySlug.set(p.slug, p.slug);
    if (p.legacySlug && !productBySlug.has(p.legacySlug)) productBySlug.set(p.legacySlug, p.slug);
  }
  const categoryBySlug = new Map<string, string>();
  for (const c of categories) {
    categoryBySlug.set(c.slug, c.slug);
    if (c.legacySlug && !categoryBySlug.has(c.legacySlug)) categoryBySlug.set(c.legacySlug, c.slug);
  }
  const pageSlugs = new Set(pages.map((p) => p.slug));
  const existingSet = new Set(existing.map((e) => normalizePath(e.fromPath)));
  const seen = new Set<string>();
  const out: RedirectProposal[] = [];

  for (const input of inputs.slice(0, 2000)) {
    const fromPath = toPath(input);
    if (!fromPath || seen.has(fromPath)) continue;
    seen.add(fromPath);
    const segments = fromPath.split("/").filter(Boolean).map((s) => slugify(s));
    const last = segments[segments.length - 1] ?? "";
    const first = segments[0] ?? "";
    let target: string | null = STATIC_MAP[fromPath] ?? null;
    let reason = target ? "Page équivalente" : "";
    if (!target && ["produit", "product", "location"].includes(first) && productBySlug.has(last)) {
      target = `/produit/${productBySlug.get(last)}`;
      reason = "Produit (slug identique)";
    }
    if (!target && ["categorie-produit", "product-category", "type-materiel", "categorie"].includes(first)) {
      for (let i = segments.length - 1; i >= 1 && !target; i -= 1) {
        const s = segments[i] as string;
        if (categoryBySlug.has(s)) {
          target = `/catalogue/${categoryBySlug.get(s)}`;
          reason = "Catégorie (slug identique)";
        }
      }
      if (!target) {
        target = "/catalogue";
        reason = "Catégorie inconnue → catalogue";
      }
    }
    if (!target && productBySlug.has(last)) {
      target = `/produit/${productBySlug.get(last)}`;
      reason = "Produit (dernier segment)";
    }
    if (!target && categoryBySlug.has(last)) {
      target = `/catalogue/${categoryBySlug.get(last)}`;
      reason = "Catégorie (dernier segment)";
    }
    if (!target && pageSlugs.has(last)) {
      target = `/${last}`;
      reason = "Page éditoriale";
    }
    if (target === fromPath) {
      out.push({ input, fromPath, toPath: null, reason: "URL identique sur le nouveau site : aucune redirection nécessaire", existing: false });
      continue;
    }
    out.push({ input, fromPath, toPath: target, reason: target ? reason : "Aucune correspondance : à définir manuellement", existing: existingSet.has(fromPath) });
  }
  return out;
}
