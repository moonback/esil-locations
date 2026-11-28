"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowLeftRight, ExternalLink, FileText, FolderTree, Inbox, LayoutDashboard, LogOut, Mail, Menu, Package, ScrollText, Settings, Upload, Users, X } from "lucide-react";
import { logoutAction } from "@/lib/actions/admin/auth";
import { LogoMark } from "@/components/layout/logo";
import { cn } from "@/lib/utils/cn";

const ICONS = { LayoutDashboard, Package, FolderTree, Inbox, Mail, FileText, Settings, Users, Upload, ArrowLeftRight, ScrollText } as const;
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };

export function AdminSidebar({ items, user }: { items: NavItem[]; user: { name: string; role: string } }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  const nav = (
    <nav aria-label="Administration" className="flex h-full flex-col">
      <Link href="/admin" className="mb-8 flex items-center gap-3 px-2">
        <LogoMark />
        <span className="font-display text-lg font-extrabold">ESIL <span className="text-muted">admin</span></span>
      </Link>
      <ul className="space-y-1">
        {items.map((item) => {
          const Icon = ICONS[item.icon];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors", isActive(item.href) ? "bg-violet text-white" : "text-paper/75 hover:bg-white/5 hover:text-paper")}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                {item.badge ? <span className="rounded-full bg-lime px-2 py-0.5 text-xs font-bold text-ink">{item.badge}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto space-y-2 border-t border-white/8 pt-4">
        <Link href="/" target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted hover:text-paper">
          <ExternalLink className="size-4" aria-hidden="true" /> Voir le site
        </Link>
        <Link href="/admin/compte" className="block rounded-xl px-3 py-2 text-sm hover:bg-white/5">
          <p className="font-semibold">{user.name}</p>
          <p className="text-xs text-muted">{user.role} · mon compte</p>
        </Link>
        <form action={logoutAction}>
          <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted hover:bg-danger/10 hover:text-danger">
            <LogOut className="size-4" aria-hidden="true" /> Se déconnecter
          </button>
        </form>
      </div>
    </nav>
  );
  return (
    <>
      <div className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-white/8 bg-ink/90 px-4 backdrop-blur lg:hidden">
        <Link href="/admin" className="flex items-center gap-2 font-display font-extrabold"><LogoMark className="size-7" /> ESIL admin</Link>
        <button type="button" onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-full border border-white/12" aria-label="Ouvrir le menu">
          <Menu className="size-5" />
        </button>
      </div>
      <aside className="admin-atmosphere fixed inset-y-0 left-0 hidden w-64 border-r border-white/8 bg-ink-2 p-5 lg:block">{nav}</aside>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/70" onClick={() => setOpen(false)} />
          <div className="admin-atmosphere absolute inset-y-0 left-0 w-72 overflow-y-auto bg-ink-2 p-5">
            <button type="button" onClick={() => setOpen(false)} className="absolute top-4 right-4 grid size-10 place-items-center rounded-full border border-white/12" aria-label="Fermer le menu">
              <X className="size-5" />
            </button>
            {nav}
          </div>
        </div>
      ) : null}
    </>
  );
}
