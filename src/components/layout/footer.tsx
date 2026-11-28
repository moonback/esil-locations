import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { getPublicCategoryTree } from "@/lib/services/categories";
import { getSiteSettings, telHref } from "@/lib/services/settings";
import { EDITORIAL_PAGES } from "@/config/business";
import { Logo } from "./logo";

export async function Footer() {
  const [s, tree] = await Promise.all([getSiteSettings(), getPublicCategoryTree()]);
  const categories = tree.filter((c) => c.productCount > 0);
  const social = [
    { label: "Facebook", href: s.social.facebook },
    { label: "Instagram", href: s.social.instagram },
    { label: "TikTok", href: s.social.tiktok },
    { label: "LinkedIn", href: s.social.linkedin },
  ].filter((x): x is { label: string; href: string } => Boolean(x.href));
  const address = [s.addressLine, [s.postalCode, s.city].filter(Boolean).join(" ")].filter(Boolean);

  return (
    <footer className="relative mt-24 overflow-hidden border-t border-white/8 bg-ink-2">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[60rem] -translate-x-1/2 rounded-full bg-violet/20 blur-[120px]" />
      <div className="container-x relative grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Logo />
          <p className="mt-5 max-w-sm leading-relaxed text-muted">
            {s.tagline ?? "Location de matériel et d'animations événementielles."}
          </p>
          {social.length ? (
            <ul className="mt-6 flex flex-wrap gap-2">
              {social.map((x) => (
                <li key={x.label}>
                  <a href={x.href} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-full border border-white/12 px-4 py-2 text-sm font-semibold transition-colors hover:border-lime hover:text-lime">
                    {x.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="lg:col-span-2">
          <h2 className="mb-4 font-sans text-xs font-bold tracking-[0.2em] text-muted uppercase">Catalogue</h2>
          <ul className="space-y-2.5">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/catalogue/${c.slug}`} className="text-paper/80 transition-colors hover:text-lime">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-2">
          <h2 className="mb-4 font-sans text-xs font-bold tracking-[0.2em] text-muted uppercase">ESIL</h2>
          <ul className="space-y-2.5">
            {[
              { href: "/a-propos", label: "À propos" },
              { href: "/contact", label: "Contact" },
              { href: "/devis", label: "Demande de devis" },
              { href: "/panier", label: "Ma sélection" },
            ].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-paper/80 transition-colors hover:text-lime">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-4 text-paper/80 lg:col-span-4">
          <h2 className="mb-4 font-sans text-xs font-bold tracking-[0.2em] text-muted uppercase">Nous joindre</h2>
          {s.phone ? (
            <a href={telHref(s.phone)} className="flex items-center gap-3 font-display text-2xl font-bold text-paper transition-colors hover:text-lime">
              <Phone className="size-5 text-lime" aria-hidden="true" />
              {s.phone}
            </a>
          ) : null}
          {s.email ? (
            <a href={`mailto:${s.email}`} className="flex items-center gap-3 transition-colors hover:text-lime">
              <Mail className="size-4 text-muted" aria-hidden="true" />
              {s.email}
            </a>
          ) : null}
          {address.length ? (
            <p className="flex gap-3">
              <MapPin className="mt-1 size-4 shrink-0 text-muted" aria-hidden="true" />
              <span>{address.join(", ")}</span>
            </p>
          ) : null}
          {s.openingHours ? (
            <p className="flex gap-3">
              <Clock className="mt-1 size-4 shrink-0 text-muted" aria-hidden="true" />
              <span className="whitespace-pre-line">{s.openingHours}</span>
            </p>
          ) : null}
        </div>
      </div>
      <div className="border-t border-white/8">
        <div className="container-x flex flex-col gap-4 py-6 text-sm text-muted md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {s.companyName}. Une demande de devis ne vaut pas réservation.
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {EDITORIAL_PAGES.map((p) => (
              <li key={p.slug}>
                <Link href={`/${p.slug}`} className="transition-colors hover:text-paper">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
