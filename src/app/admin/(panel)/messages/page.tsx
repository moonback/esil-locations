import { MessageStatusButtons } from "@/components/admin/site-forms";
import { AdminHeader } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { requirePagePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { formatDateTime } from "@/lib/utils/dates";
import Link from "next/link";

export const metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ archives?: string }> }) {
  await requirePagePermission("messages:view");
  const archived = (await searchParams).archives === "1";
  const messages = await prisma.contactMessage.findMany({
    where: archived ? { status: "ARCHIVED" } : { status: { not: "ARCHIVED" } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return (
    <>
      <AdminHeader
        title="Messages de contact"
        description={archived ? "Messages archivés" : `${messages.length} message(s)`}
        actions={<Link href={archived ? "/admin/messages" : "/admin/messages?archives=1"} className="text-sm text-lime hover:underline">{archived ? "← Messages actifs" : "Voir les archives"}</Link>}
      />
      <ul className="space-y-4">
        {messages.map((m) => (
          <li key={m.id} className="rounded-3xl border border-white/8 bg-ink-2 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-bold">{m.name} {m.status === "NEW" ? <Badge tone="lime">Nouveau</Badge> : null}</p>
                <p className="text-sm text-muted">
                  <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`} className="text-lime hover:underline">{m.email}</a>
                  {m.phone ? ` · ${m.phone}` : ""} · {formatDateTime(m.createdAt)}
                </p>
              </div>
              <MessageStatusButtons id={m.id} status={m.status} />
            </div>
            <p className="mt-3 text-sm font-semibold">{m.subject}</p>
            <p className="mt-1 text-sm whitespace-pre-line text-paper/80">{m.message}</p>
          </li>
        ))}
        {!messages.length ? <li className="rounded-3xl border border-dashed border-white/15 p-10 text-center text-muted">Aucun message.</li> : null}
      </ul>
    </>
  );
}
