import Link from "next/link";
import { type ProductCardView } from "@/types/catalog";
import { QuickAddButton } from "@/components/cart/add-to-cart-button";
import { Price } from "./price";
import { ProductVisual } from "./product-visual";

export function ProductCard({ product, priority = false }: { product: ProductCardView; priority?: boolean }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/8 bg-ink-2 transition-all duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:border-violet/50 hover:shadow-glow">
      <div className="relative">
        <ProductVisual
          image={product.image}
          name={product.name}
          hint={product.category?.name ?? ""}
          priority={priority}
          className="aspect-[4/3]"
          imgClassName="transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.06]"
        />
        {product.category ? (
          <span className="absolute top-4 left-4 rounded-full bg-ink/75 px-3 py-1 text-xs font-semibold backdrop-blur">{product.category.name}</span>
        ) : null}
        {!product.isAvailable ? (
          <span className="absolute top-4 right-4 rounded-full bg-warning px-3 py-1 text-xs font-bold text-ink">Indisponible</span>
        ) : product.regularPriceCents !== null && product.priceCents !== null && product.priceCents < product.regularPriceCents ? (
          <span className="absolute top-4 right-4 rounded-full bg-lime px-3 py-1 text-xs font-bold text-ink">Tarif doux</span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-sans text-base leading-snug font-bold tracking-normal">
          <Link href={`/produit/${product.slug}`} className="line-clamp-2 after:absolute after:inset-0 after:content-['']">
            {product.name}
          </Link>
        </h3>
        {product.excerpt ? <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{product.excerpt}</p> : null}
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <Price cents={product.priceCents} regularCents={product.regularPriceCents} unit={product.priceUnit} note={product.priceNote} />
          <QuickAddButton
            product={{
              id: product.id,
              slug: product.slug,
              name: product.name,
              imageUrl: product.image?.url ?? null,
              priceCents: product.priceCents,
              priceUnit: product.priceUnit,
              stockQuantity: product.stockQuantity,
              isAvailable: product.isAvailable,
            }}
          />
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, priorityCount = 0 }: { products: ProductCardView[]; priorityCount?: number }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id} className="flex">
          <div className="w-full">
            <ProductCard product={p} priority={i < priorityCount} />
          </div>
        </li>
      ))}
    </ul>
  );
}
