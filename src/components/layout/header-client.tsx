"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronDown, Menu, Phone, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { cn } from "@/lib/utils/cn";

type NavCategory = { name: string; slug: string; count: number };

export function HeaderShell({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={cn(
        "sticky top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500",
        scrolled ? "border-b border-white/10 bg-ink/80 shadow-[0_12px_40px_-28px_rgb(99_91_255/0.8)] backdrop-blur-2xl" : "border-b border-transparent bg-transparent",
      )}
    >
      {children}
    </header>
  );
}

export function CartButton() {
  const { count, isReady } = useCart();
  return (
    <Link
      href="/panier"
      className="relative inline-flex h-11 items-center gap-2 rounded-full border border-white/12 px-4 text-[0.95rem] font-semibold transition-colors hover:border-white/35"
      aria-label={isReady && count > 0 ? `Ma sélection : ${count} article${count > 1 ? "s" : ""}` : "Ma sélection"}
    >
      <ShoppingBag className="size-[1.1rem]" aria-hidden="true" />
      <span className="hidden md:inline">Sélection</span>
      <span
        data-testid="cart-count"
        className={cn(
          "grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold transition-all duration-300",
          isReady && count > 0 ? "scale-100 bg-violet text-white" : "scale-90 bg-white/10 text-paper/60",
        )}
      >
        {isReady ? count : 0}
      </span>
    </Link>
  );
}

export function CatalogMenu({ categories }: { categories: NavCategory[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative" onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="catalog-menu"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.95rem] font-medium text-paper/80 transition-colors hover:bg-white/5 hover:text-paper"
      >
        Catalogue
        <ChevronDown className={cn("size-4 transition-transform duration-300", open && "rotate-180")} aria-hidden="true" />
      </button>
      <div
        id="catalog-menu"
        className={cn(
          "absolute top-full left-1/2 w-[34rem] -translate-x-1/2 pt-3 transition-all duration-300",
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0",
        )}
      >
        <div className="event-glow overflow-hidden rounded-3xl border border-white/10 bg-ink-2/95 p-3 shadow-lift backdrop-blur-2xl">
          <ul className="grid grid-cols-2 gap-1">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/catalogue/${c.slug}`} className="group flex items-center justify-between rounded-2xl px-4 py-3 transition-colors hover:bg-white/5">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-xs text-muted group-hover:text-lime">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/catalogue" className="mt-2 flex items-center justify-between rounded-2xl bg-violet px-4 py-3 font-semibold text-white transition-colors hover:bg-violet-600">
            Tout le catalogue
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function MobileMenu({ categories, phone }: { categories: NavCategory[]; phone: string | null }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid size-11 place-items-center rounded-full border border-white/12 lg:hidden"
        aria-label="Ouvrir le menu"
        aria-expanded={open}
        aria-controls="mobile-menu"
      >
        <Menu className="size-5" />
      </button>
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={cn("fixed inset-0 z-[60] lg:hidden", open ? "visible" : "invisible")}
      >
        <div className={cn("absolute inset-0 bg-ink/70 backdrop-blur-sm transition-opacity duration-300", open ? "opacity-100" : "opacity-0")} onClick={() => setOpen(false)} />
        <div
          className={cn(
            "event-glow absolute inset-y-0 right-0 flex w-full max-w-sm flex-col overflow-y-auto border-l border-white/10 bg-ink-2 p-6 transition-transform duration-500 ease-[var(--ease-out-expo)]",
            open ? "translate-x-0" : "translate-x-full",
          )}
        >
          <div className="mb-8 flex items-center justify-between">
            <span className="font-display text-xl font-extrabold">Menu</span>
            <button type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-full border border-white/12" aria-label="Fermer le menu">
              <X className="size-5" />
            </button>
          </div>
          <p className="mb-3 text-xs font-bold tracking-[0.2em] text-muted uppercase">Catalogue</p>
          <ul className="mb-8 space-y-1">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/catalogue/${c.slug}`} className="flex items-center justify-between rounded-xl px-3 py-3 text-lg font-semibold hover:bg-white/5">
                  {c.name}
                  <span className="text-sm text-muted">{c.count}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href="/catalogue" className="flex rounded-xl px-3 py-3 text-lg font-semibold text-lime hover:bg-white/5">
                Tout le catalogue →
              </Link>
            </li>
          </ul>
          <ul className="space-y-1 border-t border-white/10 pt-6">
            {[
              { href: "/a-propos", label: "À propos" },
              { href: "/contact", label: "Contact" },
              { href: "/panier", label: "Ma sélection" },
            ].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block rounded-xl px-3 py-3 text-lg font-semibold hover:bg-white/5">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-auto space-y-3 pt-8">
            <Link href="/devis" className="flex h-14 items-center justify-center rounded-full bg-lime font-bold text-ink">
              Demander un devis
            </Link>
            {phone ? (
              <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="flex h-14 items-center justify-center gap-2 rounded-full border border-white/15 font-semibold">
                <Phone className="size-4" aria-hidden="true" /> {phone}
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
