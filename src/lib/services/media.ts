import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const ALLOWED_IMAGE_MIME = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"] as const;
const SHARP_FORMATS = new Set(["jpeg", "png", "webp", "avif", "gif", "heif"]);
const MAX_DIMENSION = 2400;

export class MediaError extends Error {}

export function uploadRoot(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./storage/uploads");
}

export function maxUploadBytes(): number {
  const mb = Number(process.env.UPLOAD_MAX_MB || 8);
  return Math.max(1, Math.min(50, Number.isFinite(mb) ? mb : 8)) * 1024 * 1024;
}

/** Résout une clé de stockage en chemin absolu, en refusant toute sortie du dossier racine. */
export function resolveStorageKey(key: string): string {
  if (!/^[a-z0-9/_.-]+$/i.test(key) || key.includes("..") || key.startsWith("/")) {
    throw new MediaError("Chemin de média invalide.");
  }
  const root = uploadRoot();
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) throw new MediaError("Chemin de média invalide.");
  return full;
}

export type StoredImage = { storageKey: string; url: string; width: number; height: number; sizeBytes: number; mimeType: string };

/**
 * Vérifie réellement le contenu (décodage par sharp — le type MIME déclaré ne
 * suffit pas), supprime les métadonnées EXIF/GPS, redimensionne et convertit en WebP.
 */
export async function processAndStoreImage(input: Buffer, folder = "products", maxBytes = maxUploadBytes()): Promise<StoredImage> {
  if (input.byteLength > maxBytes) {
    throw new MediaError(`Fichier trop volumineux (max ${Math.round(maxBytes / 1024 / 1024)} Mo).`);
  }
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(input, { limitInputPixels: 80_000_000 }).metadata();
  } catch {
    throw new MediaError("Le fichier n'est pas une image valide.");
  }
  if (!meta.format || !SHARP_FORMATS.has(meta.format)) {
    throw new MediaError("Format d'image non pris en charge (JPEG, PNG, WebP, AVIF ou GIF).");
  }
  const { data, info } = await sharp(input, { limitInputPixels: 80_000_000, animated: false })
    .rotate()
    .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const now = new Date();
  const key = `${folder}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomBytes(12).toString("hex")}.webp`;
  const full = resolveStorageKey(key);
  await mkdir(/*turbopackIgnore: true*/ path.dirname(full), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ full, data);
  return { storageKey: key, url: `/media/${key}`, width: info.width, height: info.height, sizeBytes: data.byteLength, mimeType: "image/webp" };
}

export async function storeUploadedFile(file: File, folder = "products"): Promise<StoredImage> {
  if (!(ALLOWED_IMAGE_MIME as readonly string[]).includes(file.type)) {
    throw new MediaError(`Type de fichier refusé : ${file.type || "inconnu"}.`);
  }
  if (file.size > maxUploadBytes()) {
    throw new MediaError(`« ${file.name} » dépasse ${Math.round(maxUploadBytes() / 1024 / 1024)} Mo.`);
  }
  return processAndStoreImage(Buffer.from(await file.arrayBuffer()), folder);
}

export async function deleteStoredFile(storageKey: string | null | undefined): Promise<void> {
  if (!storageKey) return;
  try {
    await rm(/*turbopackIgnore: true*/ resolveStorageKey(storageKey), { force: true });
  } catch {
    // fichier déjà absent : rien à faire
  }
}

export async function readStoredFile(storageKey: string): Promise<{ data: Buffer; size: number } | null> {
  try {
    const full = resolveStorageKey(storageKey);
    const s = await stat(/*turbopackIgnore: true*/ full);
    if (!s.isFile()) return null;
    return { data: await readFile(/*turbopackIgnore: true*/ full), size: s.size };
  } catch {
    return null;
  }
}

// -----------------------------------------------------------------------------
// Téléchargement d'images distantes (import WooCommerce) — protection SSRF
// -----------------------------------------------------------------------------

export function allowedImportHosts(): string[] {
  return (process.env.IMPORT_IMAGE_ALLOWED_HOSTS || "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedRemoteUrl(raw: string, hosts: string[] = allowedImportHosts()): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && !url.username && !url.password && (url.port === "" || url.port === "443") && hosts.includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** Télécharge une image depuis un hôte autorisé (https, liste blanche, taille et durée bornées). */
export async function downloadRemoteImage(rawUrl: string, fetchImpl: typeof fetch = fetch): Promise<Buffer> {
  let current = rawUrl;
  for (let hop = 0; hop < 4; hop += 1) {
    if (!isAllowedRemoteUrl(current)) throw new MediaError(`Hôte non autorisé : ${current}`);
    const res = await fetchImpl(current, { redirect: "manual", signal: AbortSignal.timeout(20_000), headers: { accept: "image/*" } });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new MediaError("Redirection sans destination.");
      current = new URL(location, current).toString();
      continue;
    }
    if (!res.ok) throw new MediaError(`Réponse HTTP ${res.status}`);
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) throw new MediaError(`Contenu non image (${type || "inconnu"})`);
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > maxUploadBytes() * 2) throw new MediaError("Image distante trop volumineuse.");
    const reader = res.body?.getReader();
    if (!reader) throw new MediaError("Réponse vide.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxUploadBytes() * 2) {
        await reader.cancel();
        throw new MediaError("Image distante trop volumineuse.");
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  }
  throw new MediaError("Trop de redirections.");
}
