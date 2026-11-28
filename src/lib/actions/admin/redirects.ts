"use server";

import Papa from "papaparse";
import { prisma } from "@/lib/db/prisma";
import { audit } from "@/lib/services/audit";
import { proposeRedirects, type RedirectProposal } from "@/lib/services/redirect-mapping";
import { invalidateRedirectCache, normalizePath } from "@/lib/services/redirects";
import { redirectSchema } from "@/lib/validation/admin";
import { idSchema } from "@/lib/validation/common";
import { requirePermission } from "@/lib/auth/guards";
import { formDataToObject, guarded, zodFieldErrors, type ActionState } from "./helpers";

async function upsertRedirect(fromPath: string, toPath: string, statusCode = 301, note?: string) {
  const from = normalizePath(fromPath);
  if (from === normalizePath(toPath)) throw new Error("La source et la destination sont identiques.");
  await prisma.redirect.upsert({ where: { fromPath: from }, update: { toPath, statusCode, note: note ?? null }, create: { fromPath: from, toPath, statusCode, note: note ?? null } });
}

export async function saveRedirectAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("redirects:manage", async (user) => {
    const parsed = redirectSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "Données invalides.", fieldErrors: zodFieldErrors(parsed.error) };
    await upsertRedirect(parsed.data.fromPath, parsed.data.toPath, parsed.data.statusCode, parsed.data.note);
    invalidateRedirectCache();
    await audit({ userId: user.id, action: "redirect.save", entityType: "Redirect", details: { from: parsed.data.fromPath, to: parsed.data.toPath } });
    return { ok: true, message: "Redirection enregistrée." };
  });
}

export async function deleteRedirectAction(id: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("redirects:manage", async (user) => {
    idSchema.parse(id);
    const r = await prisma.redirect.delete({ where: { id } });
    invalidateRedirectCache();
    await audit({ userId: user.id, action: "redirect.delete", entityType: "Redirect", details: { from: r.fromPath } });
    return { ok: true, message: "Redirection supprimée." };
  });
}

/** Import CSV : colonnes « ancienne_url,nouvelle_url » (en-tête facultatif). */
export async function importRedirectsCsvAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("redirects:manage", async (user) => {
    const file = formData.get("file");
    if (!(file instanceof File) || !file.size || file.size > 2 * 1024 * 1024) return { ok: false, message: "Fichier CSV requis (2 Mo max)." };
    const parsed = Papa.parse<string[]>((await file.text()).replace(/^﻿/, ""), { skipEmptyLines: true });
    let ok = 0;
    const errors: string[] = [];
    for (const [i, row] of parsed.data.entries()) {
      const [from, to] = row.map((c) => c.trim());
      if (!from || !to || (i === 0 && !from.includes("/"))) continue;
      const check = redirectSchema.safeParse({ fromPath: from, toPath: to });
      if (!check.success) {
        errors.push(`ligne ${i + 1}`);
        continue;
      }
      try {
        await upsertRedirect(check.data.fromPath, check.data.toPath, 301, "Import CSV");
        ok += 1;
      } catch {
        errors.push(`ligne ${i + 1}`);
      }
    }
    invalidateRedirectCache();
    await audit({ userId: user.id, action: "redirect.import", entityType: "Redirect", details: { ok, errors: errors.length } });
    return { ok: ok > 0, message: `${ok} redirection(s) importée(s).${errors.length ? ` Lignes ignorées : ${errors.slice(0, 10).join(", ")}${errors.length > 10 ? "…" : ""}.` : ""}` };
  });
}

export async function proposeRedirectsAction(text: string): Promise<{ ok: boolean; proposals: RedirectProposal[]; message?: string }> {
  try {
    await requirePermission("redirects:manage");
  } catch {
    return { ok: false, proposals: [], message: "Accès refusé." };
  }
  const urls = text
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter((s) => s.startsWith("/") || /^https?:\/\//i.test(s));
  // Un sitemap XML collé tel quel : on extrait les <loc>.
  const locs = [...text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] as string);
  return { ok: true, proposals: await proposeRedirects(locs.length ? locs : urls) };
}

export async function applyProposalsAction(pairs: { fromPath: string; toPath: string }[]): Promise<{ ok: boolean; message: string }> {
  try {
    const user = await requirePermission("redirects:manage");
    let ok = 0;
    for (const p of pairs.slice(0, 2000)) {
      const check = redirectSchema.safeParse({ fromPath: p.fromPath, toPath: p.toPath });
      if (!check.success) continue;
      try {
        await upsertRedirect(check.data.fromPath, check.data.toPath, 301, "Plan de correspondance");
        ok += 1;
      } catch {
        // source = destination : ignorée
      }
    }
    invalidateRedirectCache();
    await audit({ userId: user.id, action: "redirect.mapping", entityType: "Redirect", details: { ok } });
    return { ok: true, message: `${ok} redirection(s) créée(s).` };
  } catch {
    return { ok: false, message: "Accès refusé." };
  }
}
