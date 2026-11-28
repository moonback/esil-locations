import "server-only";
import { prisma } from "@/lib/db/prisma";

export type RateLimitResult = { allowed: boolean; remaining: number; resetAt: Date };

/**
 * Limitation de débit à fenêtre fixe, stockée en PostgreSQL : fonctionne avec
 * plusieurs instances de l'application. Une seule requête atomique (upsert SQL).
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  const rows = await prisma.$queryRaw<{ count: number; expiresAt: Date }[]>`
    INSERT INTO "RateLimit" ("key", "count", "expiresAt")
    VALUES (${key}, 1, ${expiresAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."expiresAt" < ${now} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "expiresAt" = CASE WHEN "RateLimit"."expiresAt" < ${now} THEN ${expiresAt} ELSE "RateLimit"."expiresAt" END
    RETURNING "count", "expiresAt"`;
  const row = rows[0];
  const count = row?.count ?? 1;
  // Nettoyage opportuniste des fenêtres expirées (1 fois sur 50).
  if (Math.random() < 0.02) {
    await prisma.rateLimit.deleteMany({ where: { expiresAt: { lt: now } } }).catch(() => undefined);
  }
  return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetAt: row?.expiresAt ?? expiresAt };
}
