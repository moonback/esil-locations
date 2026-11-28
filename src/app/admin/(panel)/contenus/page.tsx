import Link from "next/link";
import { AboutForm, HeroImageForm, HomepageForm } from "@/components/admin/site-forms";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { requirePagePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { getSiteSettings } from "@/lib/services/settings";
import { formatDateTime } from "@/lib/utils/dates";

export const metadata = { title: "Contenus" };

export default async function ContentPage() {
  await requirePagePermission("content:manage");
  const [s, pages] = await Promise.all([getSiteSettings(), prisma.page.findMany({ orderBy: { title: "asc" } })]);
  return (
    <>
      <AdminHeader title="Contenus" description="Textes de la page d'accueil, de la page À propos et pages légales. Les coordonnées se gèrent dans Réglages." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Page d'accueil">
          <HomepageForm defaults={s.homepage} />
        </Panel>
        <div className="space-y-6">
          <Panel title="Visuel d'accueil (facultatif)">
            <HeroImageForm current={s.heroImageUrl} />
          </Panel>
          <Panel title="Pages éditoriales">
            <ul className="divide-y divide-white/8">
              {pages.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-white/[0.025]">
                  <div>
                    <Link href={`/admin/contenus/pages/${p.slug}`} className="font-semibold hover:text-lime">{p.title}</Link>
                    <p className="mt-1 text-xs text-muted">/{p.slug} · modifiée le {formatDateTime(p.updatedAt)}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                    {p.needsReview ? <Badge tone="warning">À compléter</Badge> : null}
                    <Badge tone={p.isPublished ? "success" : "neutral"}>{p.isPublished ? "Publiée" : "Masquée"}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Page À propos">
            <AboutForm defaults={{ title: s.about.title ?? "", intro: s.about.intro ?? "", body: s.about.body ?? "" }} />
          </Panel>
        </div>
      </div>
    </>
  );
}
