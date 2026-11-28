import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { BulkStatusForm } from "@/components/admin/bulk-form";
import { PublishLegacyButton } from "@/components/admin/misc-actions";
import { AdminHeader, EmptyRow, FilterBar, ProductStatusBadge, Table, adminInput } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { categoryOptions } from "@/lib/admin-options";
import { requirePagePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { listAdminProducts } from "@/lib/services/products";
import { formatPrice } from "@/lib/utils/money";
import { formatDateTime } from "@/lib/utils/dates";
import { PRICE_UNIT_LABELS } from "@/config/business";

export const metadata = { title: "Produits" };

type SP = { q?: string; statut?: string; categorie?: string; probleme?: string; page?: string };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePagePermission("products:manage");
  const sp = await searchParams;
  const status = sp.statut === "DRAFT" || sp.statut === "PUBLISHED" || sp.statut === "ARCHIVED" ? sp.statut : undefined;
  const issues = sp.probleme === "noprice" || sp.probleme === "noimage" || sp.probleme === "pendingimages" ? sp.probleme : undefined;
  const [data, cats, legacyDrafts] = await Promise.all([
    listAdminProducts({ q: sp.q, status, categoryId: sp.categorie || undefined, issues, page: Number(sp.page) || 1 }),
    categoryOptions(),
    prisma.product.count({ where: { status: "DRAFT", legacyStatus: { startsWith: "publié · " }, NOT: { legacyStatus: "publié · masqué" } } }),
  ]);
  const qs = (page: number) => {
    const p = new URLSearchParams(Object.entries({ ...sp, page: String(page) }).filter(([, v]) => v) as [string, string][]);
    return `/admin/produits?${p.toString()}`;
  };
  return (
    <>
      <AdminHeader
        title="Produits"
        description={`${data.total} produit(s)`}
        actions={<ButtonLink href="/admin/produits/nouveau" variant="lime"><Plus className="size-4" aria-hidden="true" /> Nouveau produit</ButtonLink>}
      />
      {legacyDrafts > 0 ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet/40 bg-violet/10 p-4 text-sm">
          <p><strong>{legacyDrafts}</strong> produit(s) importé(s) en brouillon étaient publics sur l&apos;ancien site. Après relecture, vous pouvez les publier en une fois.</p>
          <PublishLegacyButton />
        </div>
      ) : null}
      <FilterBar>
        <input name="q" defaultValue={sp.q} placeholder="Nom, référence, mot-clé…" className={`${adminInput} w-64`} aria-label="Rechercher" />
        <select name="statut" defaultValue={sp.statut ?? ""} className={adminInput} aria-label="Statut">
          <option value="">Tous les statuts</option>
          <option value="PUBLISHED">Publiés</option>
          <option value="DRAFT">Brouillons</option>
          <option value="ARCHIVED">Archivés</option>
        </select>
        <select name="categorie" defaultValue={sp.categorie ?? ""} className={`${adminInput} max-w-56`} aria-label="Catégorie">
          <option value="">Toutes les catégories</option>
          <option value="none">Sans catégorie</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select name="probleme" defaultValue={sp.probleme ?? ""} className={adminInput} aria-label="À vérifier">
          <option value="">Tous</option>
          <option value="noprice">Sans tarif</option>
          <option value="noimage">Sans image</option>
          <option value="pendingimages">Images en attente / en échec</option>
        </select>
        <button type="submit" className="h-11 rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/15">Filtrer</button>
        <Link href="/admin/produits" className="h-11 content-center px-2 text-sm text-muted hover:text-paper">Réinitialiser</Link>
      </FilterBar>
      <BulkStatusForm>
        <Table>
          <thead>
            <tr><th className="w-8"><span className="sr-only">Sélection</span></th><th>Produit</th><th>Catégorie</th><th>Tarif</th><th>Statut</th><th>Modifié</th></tr>
          </thead>
          <tbody>
            {data.items.length ? data.items.map((p) => (
              <tr key={p.id}>
                <td><input type="checkbox" name="ids" value={p.id} className="size-4 accent-lime" aria-label={`Sélectionner ${p.name}`} /></td>
                <td>
                  <div className="flex items-center gap-3">
                    <div className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-surface">
                      {p.images[0]?.url ? <Image src={p.images[0].url} alt="" fill sizes="44px" className="object-cover" /> : null}
                    </div>
                    <div className="min-w-0">
                      <Link href={`/admin/produits/${p.id}`} className="line-clamp-1 font-semibold hover:text-lime">{p.name}</Link>
                      <p className="text-xs text-muted">
                        {p.reference ? `Réf. ${p.reference} · ` : ""}{p.legacyId ? `WC #${p.legacyId} · ${p.legacyStatus ?? ""}` : "créé dans le back-office"}
                        {p._count.images ? ` · ${p._count.images} image(s) en attente` : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="text-muted">{p.category?.name ?? "—"}</td>
                <td className="whitespace-nowrap">{formatPrice(p.salePriceAmount ?? p.priceAmount) ? `${formatPrice(p.salePriceAmount ?? p.priceAmount)} ${PRICE_UNIT_LABELS[p.priceUnit]}` : <span className="text-muted">sur devis</span>}</td>
                <td><ProductStatusBadge status={p.status} />{!p.isAvailable ? <span className="ml-1 text-xs text-warning">indispo.</span> : null}</td>
                <td className="text-xs whitespace-nowrap text-muted">{formatDateTime(p.updatedAt)}</td>
              </tr>
            )) : <EmptyRow colSpan={6}>Aucun produit. Créez-en un ou lancez l&apos;import WooCommerce.</EmptyRow>}
          </tbody>
        </Table>
      </BulkStatusForm>
      <Pagination className="mt-8" page={data.page} pageCount={data.pageCount} hrefFor={qs} />
    </>
  );
}
