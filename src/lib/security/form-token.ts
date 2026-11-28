import "server-only";
import { hmac, safeEqual } from "./crypto";

/**
 * Jeton anti-robot des formulaires publics : horodatage signé (HMAC).
 * Un envoi est refusé s'il arrive trop vite (< MIN_FILL_MS, typique des robots)
 * ou si le jeton a expiré / été falsifié. Complété par un champ « pot de miel ».
 */
export const MIN_FILL_MS = 2_500;
export const MAX_TOKEN_AGE_MS = 1000 * 60 * 60 * 6;

export function createFormToken(now: number = Date.now()): string {
  const ts = now.toString(36);
  return `${ts}.${hmac(`form:${ts}`)}`;
}

export type FormTokenCheck = { ok: true } | { ok: false; reason: "invalid" | "too_fast" | "expired" };

export function verifyFormToken(token: string | null | undefined, now: number = Date.now()): FormTokenCheck {
  if (!token || typeof token !== "string") return { ok: false, reason: "invalid" };
  const [ts, sig] = token.split(".");
  if (!ts || !sig || !safeEqual(sig, hmac(`form:${ts}`))) return { ok: false, reason: "invalid" };
  const issued = parseInt(ts, 36);
  if (!Number.isFinite(issued)) return { ok: false, reason: "invalid" };
  const age = now - issued;
  if (age < MIN_FILL_MS) return { ok: false, reason: "too_fast" };
  if (age > MAX_TOKEN_AGE_MS) return { ok: false, reason: "expired" };
  return { ok: true };
}
