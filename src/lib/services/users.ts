import "server-only";
import { prisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/password";
import { type Role } from "@/generated/prisma/client";

export class UserError extends Error {}

export async function listUsers() {
  return prisma.user.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true, createdAt: true },
  });
}

export async function createUser(input: { name: string; email: string; role: Role; password: string }) {
  if (await prisma.user.findUnique({ where: { email: input.email } })) throw new UserError("Un compte existe déjà avec cet e-mail.");
  return prisma.user.create({
    data: { name: input.name, email: input.email, role: input.role, passwordHash: await hashPassword(input.password) },
    select: { id: true },
  });
}

/** Empêche de retirer le dernier administrateur actif. */
async function assertKeepsAnAdmin(userId: string, nextRole: Role, nextActive: boolean) {
  if (nextRole === "ADMIN" && nextActive) return;
  const others = await prisma.user.count({ where: { role: "ADMIN", isActive: true, id: { not: userId } } });
  if (others === 0) throw new UserError("Il doit rester au moins un administrateur actif.");
}

export async function updateUser(userId: string, input: { name: string; role: Role; isActive: boolean; password?: string }) {
  await assertKeepsAnAdmin(userId, input.role, input.isActive);
  return prisma.user.update({
    where: { id: userId },
    data: {
      name: input.name,
      role: input.role,
      isActive: input.isActive,
      ...(input.password ? { passwordHash: await hashPassword(input.password), failedLogins: 0, lockedUntil: null } : {}),
    },
  });
}

export async function deleteUser(userId: string, actingUserId: string) {
  if (userId === actingUserId) throw new UserError("Vous ne pouvez pas supprimer votre propre compte.");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new UserError("Utilisateur introuvable.");
  await assertKeepsAnAdmin(userId, "EDITOR", false);
  return prisma.user.delete({ where: { id: userId } });
}
