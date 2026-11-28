import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db/prisma";
import { sanitizeRichText } from "@/lib/security/sanitize";

export const getPublishedPage = cache(async (slug: string) => {
  const page = await prisma.page.findUnique({ where: { slug } });
  if (!page || !page.isPublished) return null;
  return { ...page, content: sanitizeRichText(page.content) };
});
