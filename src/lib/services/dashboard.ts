import "server-only";
import { prisma } from "@/lib/db/prisma";

export type MonthlyStat = { month: string; label: string; count: number; accepted: number };

/** 12 derniers mois (Europe/Paris), y compris les mois sans demande. */
export function lastTwelveMonths(now: Date = new Date()): { key: string; label: string }[] {
  const fmt = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" });
  const months: { key: string; label: string }[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push({ key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, label: fmt.format(d) });
  }
  return months;
}

export async function getDashboardData() {
  const since = new Date();
  since.setUTCMonth(since.getUTCMonth() - 11, 1);
  since.setUTCHours(0, 0, 0, 0);

  const [products, published, drafts, categories, quotes, pending, newMessages, latest, monthlyRows, pendingImages] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { status: "PUBLISHED" } }),
    prisma.product.count({ where: { status: "DRAFT" } }),
    prisma.category.count(),
    prisma.quote.count(),
    prisma.quote.count({ where: { status: { in: ["NEW", "IN_PROGRESS"] } } }),
    prisma.contactMessage.count({ where: { status: "NEW" } }),
    prisma.quote.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, reference: true, status: true, firstName: true, lastName: true, eventType: true, eventStartDate: true, createdAt: true, estimatedTotal: true, _count: { select: { items: true } } },
    }),
    prisma.$queryRaw<{ month: string; count: bigint; accepted: bigint }[]>`
      SELECT to_char(date_trunc('month', "createdAt" AT TIME ZONE 'Europe/Paris'), 'YYYY-MM') AS month,
             COUNT(*)::bigint AS count,
             COUNT(*) FILTER (WHERE status = 'ACCEPTED')::bigint AS accepted
      FROM "Quote" WHERE "createdAt" >= ${since}
      GROUP BY 1 ORDER BY 1`,
    prisma.productImage.count({ where: { status: { in: ["PENDING", "FAILED"] } } }),
  ]);

  const byMonth = new Map(monthlyRows.map((r) => [r.month, r]));
  const monthly: MonthlyStat[] = lastTwelveMonths().map((m) => ({
    month: m.key,
    label: m.label,
    count: Number(byMonth.get(m.key)?.count ?? 0),
    accepted: Number(byMonth.get(m.key)?.accepted ?? 0),
  }));

  const topProducts = await prisma.product.findMany({
    where: { quoteCount: { gt: 0 } },
    orderBy: { quoteCount: "desc" },
    take: 5,
    select: { id: true, name: true, quoteCount: true },
  });

  return { products, published, drafts, categories, quotes, pending, newMessages, latest, monthly, topProducts, pendingImages };
}
