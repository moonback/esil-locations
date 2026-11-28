"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CUSTOMER_COOKIE } from "@/lib/auth/customer";
import { hashIp } from "@/lib/security/crypto";
import { getClientIp } from "@/lib/security/request";
import { consumeLoginToken, createCustomerSession, requestLoginLink, revokeCustomerSession } from "@/lib/services/customers";
import { emailSchema } from "@/lib/validation/common";

export type LoginLinkState = { status: "idle" | "sent" | "error"; message: string | null; email: string };

export async function requestLoginLinkAction(_prev: LoginLinkState, formData: FormData): Promise<LoginLinkState> {
  const raw = String(formData.get("email") ?? "");
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Saisissez une adresse e-mail valide.", email: raw.slice(0, 254) };
  try {
    const { allowed } = await requestLoginLink(parsed.data, hashIp(await getClientIp()));
    if (!allowed) return { status: "error", message: "Trop de demandes de lien. Réessayez dans quelques minutes.", email: parsed.data };
  } catch (error) {
    console.error("[customer] lien non envoyé", error instanceof Error ? error.message : error);
    return { status: "error", message: "Une erreur technique empêche l'envoi. Réessayez plus tard.", email: parsed.data };
  }
  return { status: "sent", message: null, email: parsed.data };
}

/** POST uniquement : les liens pré-ouverts par les messageries (GET) ne consomment pas le jeton. */
export async function signInWithTokenAction(formData: FormData): Promise<void> {
  const customer = await consumeLoginToken(String(formData.get("token") ?? ""));
  if (!customer) redirect("/espace-client?lien=invalide");
  const session = await createCustomerSession(customer.id);
  (await cookies()).set(CUSTOMER_COOKIE, session.raw, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: session.expiresAt,
  });
  redirect("/espace-client");
}

export async function signOutCustomerAction(): Promise<void> {
  const store = await cookies();
  await revokeCustomerSession(store.get(CUSTOMER_COOKIE)?.value);
  store.delete(CUSTOMER_COOKIE);
  redirect("/espace-client");
}
