import "server-only";
import { prisma } from "@/lib/db/prisma";
import { type Prisma } from "@/generated/prisma/client";

export async function audit(params: {
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Prisma.InputJsonValue;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        details: params.details,
      },
    });
  } catch (error) {
    console.error("[audit] échec d'écriture", error instanceof Error ? error.message : error);
  }
}
