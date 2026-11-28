import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

function secret(): string {
  const value = process.env.FORM_TOKEN_SECRET || process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET (ou FORM_TOKEN_SECRET) doit être défini.");
  return value;
}

export function hmac(data: string): string {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Empreinte non réversible d'une IP (RGPD : on ne stocke jamais l'IP en clair). */
export function hashIp(ip: string | null): string | null {
  if (!ip) return null;
  return createHash("sha256").update(`${secret()}:${ip}`).digest("hex").slice(0, 32);
}
