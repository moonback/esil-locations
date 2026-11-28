import "server-only";
import { prisma } from "@/lib/db/prisma";

type RedirectEntry = { toPath: string; statusCode: number };

let cache: { at: number; map: Map<string, RedirectEntry> } | null = null;
const TTL_MS = 60_000;

/** Normalise un chemin : minuscules décodées, sans slash final (sauf racine). */
export function normalizePath(pathname: string): string {
  let p = pathname;
  try {
    p = decodeURIComponent(pathname);
  } catch {
    // chemin mal encodé : on garde la forme brute
  }
  p = p.trim();
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p.toLowerCase() || "/";
}

/** Table des redirections en mémoire (rafraîchie toutes les 60 s). */
export async function getRedirectMap(): Promise<Map<string, RedirectEntry>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.map;
  const rows = await prisma.redirect.findMany({ select: { fromPath: true, toPath: true, statusCode: true } });
  const map = new Map(rows.map((r) => [normalizePath(r.fromPath), { toPath: r.toPath, statusCode: r.statusCode }]));
  cache = { at: Date.now(), map };
  return map;
}

export function invalidateRedirectCache(): void {
  cache = null;
}

export async function findRedirect(pathname: string): Promise<RedirectEntry | null> {
  const map = await getRedirectMap();
  return map.get(normalizePath(pathname)) ?? null;
}

export async function recordRedirectHit(fromPath: string): Promise<void> {
  await prisma.redirect
    .updateMany({ where: { fromPath: { equals: fromPath, mode: "insensitive" } }, data: { hits: { increment: 1 }, lastHitAt: new Date() } })
    .catch(() => undefined);
}
