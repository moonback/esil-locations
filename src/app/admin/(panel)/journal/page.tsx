import { AdminHeader, EmptyRow, Table } from "@/components/admin/ui";
import { Pagination } from "@/components/ui/pagination";
import { requirePagePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { formatDateTime } from "@/lib/utils/dates";

export const metadata = { title: "Journal" };
const PAGE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requirePagePermission("users:manage");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [total, logs] = await Promise.all([
    prisma.auditLog.count(),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { user: { select: { name: true } } } }),
  ]);
  return (
    <>
      <AdminHeader title="Journal des actions" description="Traçabilité des opérations effectuées dans le back-office." />
      <Table>
        <thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Élément</th><th>Détails</th></tr></thead>
        <tbody>
          {logs.length ? logs.map((l) => (
            <tr key={l.id}>
              <td className="text-xs whitespace-nowrap text-muted">{formatDateTime(l.createdAt)}</td>
              <td>{l.user?.name ?? "—"}</td>
              <td className="font-mono text-xs">{l.action}</td>
              <td className="text-xs">{l.entityType}{l.entityId ? ` · ${l.entityId.slice(0, 10)}` : ""}</td>
              <td className="max-w-sm truncate font-mono text-xs text-muted">{l.details ? JSON.stringify(l.details) : ""}</td>
            </tr>
          )) : <EmptyRow colSpan={5}>Aucune entrée.</EmptyRow>}
        </tbody>
      </Table>
      <Pagination className="mt-8" page={page} pageCount={Math.max(1, Math.ceil(total / PAGE))} hrefFor={(p) => `/admin/journal?page=${p}`} />
    </>
  );
}
