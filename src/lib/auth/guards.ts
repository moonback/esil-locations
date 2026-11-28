import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { auth } from "./auth";
import { can, type AppRole, type Permission } from "./permissions";

export type CurrentUser = { id: string; email: string; name: string; role: AppRole };

export class ForbiddenError extends Error {
  constructor(message = "Accès refusé") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Utilisateur courant, relu en base à chaque requête : un compte désactivé
 * ou rétrogradé perd immédiatement ses droits, même avec un JWT encore valide.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });
  if (!user || !user.isActive) return null;
  return { id: user.id, email: user.email, name: user.name, role: user.role };
});

/** Pour les pages : redirige vers la connexion, ou vers le tableau de bord si droit manquant. */
export async function requirePagePermission(permission: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/connexion");
  if (!can(user.role, permission)) redirect("/admin?refus=1");
  return user;
}

/** Pour les actions serveur : lève une erreur (jamais de redirection silencieuse). */
export async function requirePermission(permission: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new ForbiddenError("Session expirée : reconnectez-vous.");
  if (!can(user.role, permission)) throw new ForbiddenError("Vous n'avez pas les droits pour cette action.");
  return user;
}
