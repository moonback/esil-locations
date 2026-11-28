import Link from "next/link";
import { Phone, UserRound } from "lucide-react";
import { getPublicCategoryTree } from "@/lib/services/categories";
import { getSiteSettings, telHref } from "@/lib/services/settings";
import { Logo } from "./logo";
import { HeaderShell, MobileMenu, CartButton, CatalogMenu } from "./header-client";

export async function Header() {
  const [settings, tree] = await Promise.all([getSiteSettings(), getPublicCategoryTree()]);
  const categories = tree.filter((c) => c.productCount > 0).map((c) => ({ name: c.name, slug: c.slug, count: c.productCount }));
  return (
    <HeaderShell>
      <div className="container-x flex h-[4.5rem] items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
          <CatalogMenu categories={categories} />
          <Link href="/a-propos" className="rounded-full px-4 py-2 text-[0.95rem] font-medium text-paper/80 transition-colors hover:bg-white/5 hover:text-paper">
            À propos
          </Link>
          <Link href="/contact" className="rounded-full px-4 py-2 text-[0.95rem] font-medium text-paper/80 transition-colors hover:bg-white/5 hover:text-paper">
            Contact
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          {settings.phone ? (
            <a href={telHref(settings.phone)} className="hidden items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-paper/80 transition-colors hover:text-lime xl:inline-flex">
              <Phone className="size-4" aria-hidden="true" />
              {settings.phone}
            </a>
          ) : null}
          <Link href="/espace-client" aria-label="Mon espace client" className="grid size-11 place-items-center rounded-full border border-white/12 transition-colors hover:border-white/35">
            <UserRound className="size-[1.1rem]" aria-hidden="true" />
          </Link>
          <CartButton />
          <Link
            href="/devis"
            className="hidden h-11 items-center rounded-full bg-lime px-5 text-[0.95rem] font-bold text-ink transition-all hover:bg-lime-600 active:scale-95 sm:inline-flex"
          >
            Demander un devis
          </Link>
          <MobileMenu categories={categories} phone={settings.phone} />
        </div>
      </div>
    </HeaderShell>
  );
}
