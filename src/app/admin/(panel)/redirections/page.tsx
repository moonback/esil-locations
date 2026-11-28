import { DeleteRedirectButton, MappingTool, RedirectCsvForm, RedirectForm } from "@/components/admin/redirect-tools";
import { AdminHeader, EmptyRow, FilterBar, Panel, Table, adminInput } from "@/components/admin/ui";
import { Pagination } from "@/components/ui/pagination";
import { requirePagePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { formatDateTime } from "@/lib/utils/dates";

export const metadata = { title: "Redirections SEO" };
const PAGE = 50;

export default async function RedirectsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requirePagePermission("redirects:manage");
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 200);
  const where = q ? { OR: [{ fromPath: { contains: q, mode: "insensitive" as const } }, { toPath: { contains: q, mode: "insensitive" as const } }] } : {};
  const page = Math.max(1, Number(sp.page) || 1);
  const [total, rows] = await Promise.all([
    prisma.redirect.count({ where }),
    prisma.redirect.findMany({ where, orderBy: [{ hits: "desc" }, { createdAt: "desc" }], skip: (page - 1) * PAGE, take: PAGE }),
  ]);
  return (
    <>
      <AdminHeader title="Redirections SEO" description="Conservez le référencement de l'ancien site : chaque ancienne URL renvoie (301) vers la nouvelle page équivalente." />
      <div className="mb-6 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-paper/80">
        Déjà automatiques : <code>/produit/&lt;slug&gt;</code> (même URL ou ancien slug), <code>/categorie-produit/…</code>, <code>/type-materiel/…</code>, <code>/product-category/…</code>, <code>/boutique</code>, <code>/wp-content/uploads/…</code> (images importées) et tout changement de slug fait dans le back-office.
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Plan de correspondance" className="xl:col-span-2"><MappingTool /></Panel>
        <div className="space-y-6">
          <Panel title="Ajouter une redirection"><RedirectForm /></Panel>
          <Panel title="Importer un CSV"><RedirectCsvForm /></Panel>
        </div>
      </div>
      <h2 className="mt-10 mb-4 font-sans text-lg font-bold tracking-normal">{total} redirection(s)</h2>
      <FilterBar>
        <input name="q" defaultValue={q} placeholder="Rechercher un chemin…" className={`${adminInput} w-72`} aria-label="Rechercher" />
        <button type="submit" className="h-11 rounded-xl bg-white/10 px-4 text-sm font-semibold">Rechercher</button>
      </FilterBar>
      <Table>
        <thead><tr><th>Ancienne URL</th><th>Nouvelle URL</th><th>Code</th><th>Utilisations</th><th>Note</th><th /></tr></thead>
        <tbody>
          {rows.length ? rows.map((r) => (
            <tr key={r.id}>
              <td className="font-mono text-xs">{r.fromPath}</td>
              <td className="font-mono text-xs text-lime">{r.toPath}</td>
              <td>{r.statusCode}</td>
              <td className="text-xs">{r.hits}{r.lastHitAt ? <span className="text-muted"> · {formatDateTime(r.lastHitAt)}</span> : null}</td>
              <td className="text-xs text-muted">{r.note}</td>
              <td><DeleteRedirectButton id={r.id} /></td>
            </tr>
          )) : <EmptyRow colSpan={6}>Aucune redirection.</EmptyRow>}
        </tbody>
      </Table>
      <Pagination className="mt-8" page={page} pageCount={Math.max(1, Math.ceil(total / PAGE))} hrefFor={(p) => `/admin/redirections?page=${p}${q ? `&q=${encodeURIComponent(q)}` : ""}`} />
    </>
  );
}
