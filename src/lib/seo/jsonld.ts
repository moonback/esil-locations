import { absoluteUrl } from "@/config/site";
import { centsToDecimalString } from "@/lib/utils/money";

type Settings = {
  companyName: string;
  phone: string | null;
  email: string | null;
  addressLine: string | null;
  postalCode: string | null;
  city: string | null;
  country: string;
  serviceArea: string | null;
  social: Record<string, string | null>;
};

export function localBusinessJsonLd(s: Settings): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": absoluteUrl("/#organisation"),
    name: s.companyName,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/logos/esil-mark.svg"),
    image: absoluteUrl("/opengraph-image"),
    ...(s.phone ? { telephone: s.phone } : {}),
    ...(s.email ? { email: s.email } : {}),
    ...(s.addressLine || s.city
      ? {
          address: {
            "@type": "PostalAddress",
            ...(s.addressLine ? { streetAddress: s.addressLine } : {}),
            ...(s.postalCode ? { postalCode: s.postalCode } : {}),
            ...(s.city ? { addressLocality: s.city } : {}),
            addressCountry: s.country === "France" ? "FR" : s.country,
          },
        }
      : {}),
    ...(s.serviceArea ? { areaServed: s.serviceArea } : {}),
    sameAs: Object.values(s.social).filter(Boolean),
  };
}

export function websiteJsonLd(name: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    url: absoluteUrl("/"),
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${absoluteUrl("/catalogue")}?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(items: { name: string; href: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absoluteUrl(c.href) })),
  };
}

export function productJsonLd(p: {
  name: string;
  slug: string;
  description: string;
  reference: string | null;
  images: string[];
  priceCents: number | null;
  isAvailable: boolean;
  categoryName: string | null;
  brandName: string;
}): Record<string, unknown> {
  const url = absoluteUrl(`/produit/${p.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    url,
    description: p.description,
    ...(p.reference ? { sku: p.reference } : {}),
    ...(p.images.length ? { image: p.images.map((i) => absoluteUrl(i)) } : {}),
    ...(p.categoryName ? { category: p.categoryName } : {}),
    brand: { "@type": "Brand", name: p.brandName },
    ...(p.priceCents !== null
      ? {
          offers: {
            "@type": "Offer",
            url,
            price: centsToDecimalString(p.priceCents),
            priceCurrency: "EUR",
            availability: p.isAvailable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
            seller: { "@id": absoluteUrl("/#organisation") },
          },
        }
      : {}),
  };
}

export function itemListJsonLd(name: string, items: { name: string; slug: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, url: absoluteUrl(`/produit/${it.slug}`), name: it.name })),
  };
}
