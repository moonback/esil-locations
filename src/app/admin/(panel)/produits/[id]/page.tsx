import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { ActionButton } from "@/components/admin/misc-actions";
import { ImageManager } from "@/components/admin/image-manager";
import { ProductForm } from "@/components/admin/product-form";
import { AdminHeader, EmptyRow, Panel, ProductStatusBadge, Table } from "@/components/admin/ui";
import { CancelReservationButton, ReservationForm } from "@/components/admin/reservation-forms";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { RESERVATION_SOURCE_LABELS, RESERVATION_STATUS_LABELS } from "@/config/business";
import { listProductReservations } from "@/lib/services/availability";
import { formatDay, parseDay, todayInParis } from "@/lib/utils/dates";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { categoryOptions, productOptions } from "@/lib/admin-options";
import { deleteProductAction, duplicateProductAction, saveProductAction } from "@/lib/actions/admin/products";
import { requirePagePermission } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { maxUploadBytes } from "@/lib/services/media";
import { getAdminProduct } from "@/lib/services/products";
import { countQuotesForProduct } from "@/lib/services/quotes";

export const metadata = { title: "Modifier le produit" };

const STATUS_TONE: Record<keyof typeof RESERVATION_STATUS_LABELS, BadgeTone> = { PENDING: "warning", CONFIRMED: "success", CANCELLED: "neutral" };

const str = (v: { toString(): string } | null | undefined) => (v === null || v === undefined ? "" : v.toString());

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cree?: string }> }) {
  const user = await requirePagePermission("products:manage");
  const { id } = await params;
  const product = await getAdminProduct(id);
  if (!product) notFound();
  const today = todayInParis();
  const [cats, products, quoteCount, reservations, { cree }] = await Promise.all([
    categoryOptions(),
    productOptions(product.id),
    countQuotesForProduct(product.id),
    can(user.role, "reservations:manage") ? listProductReservations(product.id, parseDay(today)) : Promise.resolve(null),
    searchParams,
  ]);
  return (
    <>
      <AdminHeader
        title={product.name}
        back={{ href: "/admin/produits", label: "Produits" }}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <ProductStatusBadge status={product.status} />
            {product.legacyId ? <span>Import WooCommerce #{product.legacyId} ({product.legacyStatus})</span> : null}
            <span>· présent dans {quoteCount} demande(s)</span>
          </span>
        }
        actions={
          <>
            {product.status === "PUBLISHED" ? (
              <ButtonLink href={`/produit/${product.slug}`} target="_blank" variant="ghost"><ExternalLink className="size-4" aria-hidden="true" /> Voir</ButtonLink>
            ) : null}
            <ActionButton action={duplicateProductAction.bind(null, product.id)} label="Dupliquer" />
            {can(user.role, "products:delete") ? (
              <ActionButton action={deleteProductAction.bind(null, product.id)} label="Supprimer" variant="danger" confirm="Supprimer définitivement ce produit ? Les demandes existantes conservent leur copie." />
            ) : null}
          </>
        }
      />
      {cree ? <p role="status" className="mb-6 rounded-2xl border border-success/30 bg-success/10 p-3 text-sm text-success">Produit créé. Ajoutez maintenant ses photos.</p> : null}
      <div className="space-y-6">
        <ImageManager
          productId={product.id}
          maxMb={Math.round(maxUploadBytes() / 1024 / 1024)}
          images={product.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt, status: i.status, sourceUrl: i.sourceUrl, error: i.error, width: i.width, height: i.height }))}
        />
        <ProductForm
          action={saveProductAction.bind(null, product.id)}
          categories={cats}
          productOptions={products}
          defaults={{
            name: product.name,
            slug: product.slug,
            reference: product.reference ?? "",
            shortDescription: product.shortDescription ?? "",
            description: product.description ?? "",
            additionalInfo: product.additionalInfo ?? "",
            priceAmount: str(product.priceAmount),
            salePriceAmount: str(product.salePriceAmount),
            priceUnit: product.priceUnit,
            priceNote: product.priceNote ?? "",
            depositAmount: str(product.depositAmount),
            status: product.status,
            isAvailable: product.isAvailable,
            isFeatured: product.isFeatured,
            stockQuantity: product.stockQuantity?.toString() ?? "",
            categoryId: product.categoryId ?? "",
            metaTitle: product.metaTitle ?? "",
            metaDescription: product.metaDescription ?? "",
            tags: product.tags.join(", "),
            relatedIds: product.related.map((r) => r.targetId),
          }}
        />
        {reservations ? (
          <Panel title="Réservations et indisponibilités">
            <p className="mb-4 text-sm text-muted">
              {product.stockQuantity === null
                ? "Stock non renseigné : la disponibilité n'est pas contrôlée. Indiquez une quantité en stock pour bloquer les surréservations."
                : `Stock : ${product.stockQuantity} exemplaire(s). Les demandes de devis en attente et acceptées bloquent le matériel sur leurs dates.`}
            </p>
            <Table>
              <thead>
                <tr><th>Période</th><th>Qté</th><th>Origine</th><th>Statut</th><th>Note</th><th /></tr>
              </thead>
              <tbody>
                {reservations.length ? (
                  reservations.map((r) => (
                    <tr key={r.id} className={r.status === "CANCELLED" ? "opacity-50" : undefined}>
                      <td className="whitespace-nowrap">{formatDay(r.startDate)} → {formatDay(r.endDate)}</td>
                      <td>{r.quantity}</td>
                      <td>
                        {r.quote ? (
                          <Link href={`/admin/devis/${r.quote.id}`} className="text-lime hover:underline">{r.quote.reference}</Link>
                        ) : (
                          RESERVATION_SOURCE_LABELS[r.source]
                        )}
                        {r.quote ? <span className="block text-xs text-muted">{r.quote.firstName} {r.quote.lastName}</span> : null}
                      </td>
                      <td><Badge tone={STATUS_TONE[r.status]}>{RESERVATION_STATUS_LABELS[r.status]}</Badge></td>
                      <td className="max-w-56 text-muted">{r.note}{r.createdBy ? <span className="block text-xs">par {r.createdBy.name}</span> : null}</td>
                      <td className="text-right">{!r.quote && r.status !== "CANCELLED" ? <CancelReservationButton id={r.id} /> : null}</td>
                    </tr>
                  ))
                ) : (
                  <EmptyRow colSpan={6}>Aucune réservation à venir.</EmptyRow>
                )}
              </tbody>
            </Table>
            <h3 className="mt-6 mb-3 text-sm font-bold">Ajouter une réservation ou une indisponibilité</h3>
            <ReservationForm productId={product.id} today={today} />
          </Panel>
        ) : null}
      </div>
    </>
  );
}
