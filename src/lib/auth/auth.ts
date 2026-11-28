import "server-only";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { hashIp } from "@/lib/security/crypto";
import { rateLimit } from "@/lib/services/rate-limit";
import { audit } from "@/lib/services/audit";
import { authConfig } from "./auth.config";
import { DUMMY_HASH, verifyPassword } from "./password";

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(128),
});

class RateLimitedError extends CredentialsSignin {
  override code = "rate_limited";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  logger: {
    // Les échecs d'identifiants sont attendus : on ne journalise que les vraies erreurs.
    error(error) {
      // `type` survit à la minification (contrairement au nom de classe).
      const type = (error as { type?: string }).type;
      if (type === "CredentialsSignin") return;
      console.error("[auth]", type ?? error.name, error.message);
    },
  },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
        const limit = await rateLimit(`login:${hashIp(ip)}`, 10, 15 * 60_000);
        if (!limit.allowed) throw new RateLimitedError();

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
          await verifyPassword(password, DUMMY_HASH); // temps constant
          return null;
        }
        if (!user.isActive) return null;
        if (user.lockedUntil && user.lockedUntil > new Date()) throw new RateLimitedError();

        const valid = await verifyPassword(password, user.passwordHash);
        if (!valid) {
          const failed = user.failedLogins + 1;
          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedLogins: failed >= MAX_FAILED ? 0 : failed,
              lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000) : user.lockedUntil,
            },
          });
          if (failed >= MAX_FAILED) {
            await audit({ userId: user.id, action: "auth.locked", entityType: "User", entityId: user.id });
          }
          return null;
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
        });
        await audit({ userId: user.id, action: "auth.login", entityType: "User", entityId: user.id });
        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
});
