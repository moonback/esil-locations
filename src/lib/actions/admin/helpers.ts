import "server-only";
import { type z } from "zod";
import { ForbiddenError, requirePermission, type CurrentUser } from "@/lib/auth/guards";
import { type Permission } from "@/lib/auth/permissions";

import { type ActionState } from "./types";
export type { ActionState };
export const INITIAL_STATE: ActionState = { ok: false, message: null };

/** FormData → objet (cases à cocher absentes = false côté Zod, champs multiples en tableau). */
export function formDataToObject(fd: FormData, multi: string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    if (key.startsWith("$ACTION")) continue;
    const values = fd.getAll(key).filter((v): v is string => typeof v === "string");
    out[key] = multi.includes(key) ? values : values[values.length - 1] ?? "";
  }
  for (const key of multi) if (!(key in out)) out[key] = [];
  return out;
}

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

/**
 * Enveloppe commune des actions d'administration : vérification de la
 * permission côté serveur, erreurs métier transformées en message lisible.
 */
export async function guarded(permission: Permission, fn: (user: CurrentUser) => Promise<ActionState>): Promise<ActionState> {
  let user: CurrentUser;
  try {
    user = await requirePermission(permission);
  } catch (error) {
    return { ok: false, message: error instanceof ForbiddenError ? error.message : "Accès refusé." };
  }
  try {
    return await fn(user);
  } catch (error) {
    // Les redirections Next.js doivent se propager.
    if (error && typeof error === "object" && "digest" in error && String((error as { digest: unknown }).digest).startsWith("NEXT_")) throw error;
    const known = error instanceof Error && ["ProductError", "CategoryError", "QuoteError", "AvailabilityError", "UserError", "MediaError", "Error"].includes(error.constructor.name);
    console.error("[admin]", error instanceof Error ? error.message : error);
    return { ok: false, message: known && error instanceof Error ? error.message : "Une erreur est survenue." };
  }
}
