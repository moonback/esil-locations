import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getCustomerBySession } from "@/lib/services/customers";

/** Cookie de session client, volontairement distinct de la session Auth.js de l'équipe. */
export const CUSTOMER_COOKIE = "esil_client";

export type CurrentCustomer = { id: string; email: string };

/** Client connecté, relu en base à chaque requête (session révocable). */
export const getCurrentCustomer = cache(async (): Promise<CurrentCustomer | null> => {
  const raw = (await cookies()).get(CUSTOMER_COOKIE)?.value;
  return getCustomerBySession(raw);
});
