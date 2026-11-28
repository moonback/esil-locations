import { type PriceUnitKey } from "@/config/business";

export type ProductImageView = { id: string; url: string; alt: string; width: number | null; height: number | null };

export type ProductCardView = {
  id: string;
  name: string;
  slug: string;
  excerpt: string;
  priceCents: number | null;
  regularPriceCents: number | null;
  priceUnit: PriceUnitKey;
  priceNote: string | null;
  isAvailable: boolean;
  stockQuantity: number | null;
  image: ProductImageView | null;
  category: { name: string; slug: string } | null;
};
