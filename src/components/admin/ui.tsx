import Link from "next/link";
import { type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { QUOTE_STATUS_LABELS, PRODUCT_STATUS_LABELS, type QuoteStatusKey } from "@/config/business";

export function AdminHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {back ? (
          <Link href={back.href} className="mb-3 inline-block text-sm text-muted hover:text-lime">← {back.label}</Link>
        ) : null}
        <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
        {description ? <p className="mt-2 text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ title, children, className, actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cn("rounded-3xl border border-white/8 bg-ink-2 p-5 sm:p-6", className)}>
      {title || actions ? (
        <div className="mb-5 flex items-center justify-between gap-3">
          {title ? <h2 className="font-sans text-lg font-bold tracking-normal">{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, tone = "default", href }: { label: string; value: ReactNode; hint?: string; tone?: "default" | "lime" | "violet"; href?: string }) {
  const content = (
    <div className={cn("h-full rounded-3xl border p-5 transition-colors", tone === "lime" ? "border-lime/30 bg-lime/10" : tone === "violet" ? "border-violet/40 bg-violet/15" : "border-white/8 bg-ink-2", href && "hover:border-white/25")}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 font-display text-4xl font-extrabold">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
  return href ? <Link href={href} className="block">{content}</Link> : content;
}

const QUOTE_TONES: Record<QuoteStatusKey, BadgeTone> = {
  NEW: "lime",
  IN_PROGRESS: "violet",
  QUOTE_SENT: "warning",
  ACCEPTED: "success",
  REJECTED: "danger",
  CLOSED: "neutral",
};

export function QuoteStatusBadge({ status }: { status: QuoteStatusKey }) {
  return <Badge tone={QUOTE_TONES[status]}>{QUOTE_STATUS_LABELS[status]}</Badge>;
}

export function ProductStatusBadge({ status }: { status: keyof typeof PRODUCT_STATUS_LABELS }) {
  return <Badge tone={status === "PUBLISHED" ? "success" : status === "DRAFT" ? "warning" : "neutral"}>{PRODUCT_STATUS_LABELS[status]}</Badge>;
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-3xl border border-white/8 bg-ink-2">
      <table className="w-full min-w-[40rem] text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3 [&_th]:text-xs [&_th]:font-bold [&_th]:tracking-wider [&_th]:text-muted [&_th]:uppercase [&_thead]:border-b [&_thead]:border-white/8 [&_tbody_tr]:border-b [&_tbody_tr]:border-white/5 [&_tbody_tr:last-child]:border-0 [&_tbody_tr:hover]:bg-white/[0.02]">
        {children}
      </table>
    </div>
  );
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="py-12! text-center text-muted">{children}</td>
    </tr>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <form method="get" className="mb-6 flex flex-wrap items-end gap-3">{children}</form>;
}

export const adminInput = "h-11 rounded-xl border border-line bg-ink px-3 text-sm text-paper outline-none placeholder:text-muted-2 focus:border-violet focus:ring-4 focus:ring-violet/20";
