import Link from "next/link";
import { type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { QUOTE_STATUS_LABELS, PRODUCT_STATUS_LABELS, type QuoteStatusKey } from "@/config/business";

export function AdminHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="relative mb-8 overflow-hidden rounded-3xl border border-white/8 bg-ink-2 px-5 py-6 sm:px-7 sm:py-7">
      <div className="pointer-events-none absolute inset-0 event-glow opacity-80" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-violet/10 blur-3xl" aria-hidden="true" />
      <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {back ? (
            <Link href={back.href} className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-muted transition-colors hover:text-lime">← {back.label}</Link>
          ) : (
            <p className="mb-2 text-[0.68rem] font-bold tracking-[0.22em] text-lime uppercase">ESIL Locations · Administration</p>
          )}
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
          {description ? <div className="mt-2 text-sm text-muted sm:text-base">{description}</div> : null}
        </div>
        {actions ? <div className="relative flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

export function Panel({ title, children, className, actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cn("admin-panel min-w-0 p-5 sm:p-6", className)}>
      {title || actions ? (
        <div className="mb-5 flex items-center justify-between gap-3">
          {title ? <h2 className="font-sans text-base font-bold tracking-normal sm:text-lg">{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, tone = "default", href }: { label: string; value: ReactNode; hint?: string; tone?: "default" | "lime" | "violet"; href?: string }) {
  const content = (
    <div className={cn(
      "event-card h-full rounded-3xl border p-5 sm:p-6",
      tone === "lime" ? "border-lime/25 bg-[linear-gradient(145deg,rgb(215_243_106_/.12),rgb(16_19_29_/.96)_72%)]" : tone === "violet" ? "border-violet/35 bg-[linear-gradient(145deg,rgb(99_91_255_/.18),rgb(16_19_29_/.96)_72%)]" : "border-white/8 bg-ink-2",
      href && "cursor-pointer"
    )}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{label}</p>
        <span className={cn("mt-1 size-2 rounded-full", tone === "lime" ? "bg-lime shadow-[0_0_12px_rgb(215_243_106_/.8)]" : tone === "violet" ? "bg-violet-300 shadow-[0_0_12px_rgb(162_157_255_/.8)]" : "bg-white/25")} aria-hidden="true" />
      </div>
      <p className="mt-3 font-display text-4xl font-extrabold tracking-tight tabular-nums sm:text-[2.75rem]">{value}</p>
      {hint ? <p className="mt-2 text-xs text-muted">{hint}</p> : null}
    </div>
  );
  return href ? <Link href={href} className="block h-full rounded-3xl focus-visible:outline-offset-4">{content}</Link> : content;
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
    <div className="overflow-x-auto rounded-2xl border border-white/8 bg-ink-2/80 shadow-[0_16px_45px_-35px_rgb(0_0_0_/.9)]">
      <table className="w-full min-w-[40rem] text-left text-sm [&_td]:px-4 [&_td]:py-3.5 [&_th]:bg-white/[0.025] [&_th]:px-4 [&_th]:py-3.5 [&_th]:text-[0.68rem] [&_th]:font-bold [&_th]:tracking-[0.14em] [&_th]:text-muted [&_th]:uppercase [&_thead]:border-b [&_thead]:border-white/8 [&_tbody_tr]:border-b [&_tbody_tr]:border-white/5 [&_tbody_tr:last-child]:border-0 [&_tbody_tr:hover]:bg-violet/[0.045] [&_tbody_tr]:transition-colors">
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
  return <form method="get" className="mb-6 flex flex-wrap items-end gap-3 rounded-3xl border border-white/8 bg-ink-2/80 p-4 shadow-[0_16px_45px_-38px_rgb(0_0_0_/.9)]">{children}</form>;
}

export const adminInput = "h-11 rounded-xl border border-white/10 bg-ink/80 px-3 text-sm text-paper outline-none transition-[border-color,box-shadow] placeholder:text-muted-2 hover:border-white/20 focus:border-violet focus:ring-4 focus:ring-violet/20";
