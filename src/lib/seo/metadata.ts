import { type Metadata } from "next";
import { absoluteUrl } from "@/config/site";
import { truncate } from "@/lib/utils/text";

export const SITE_NAME = "ESIL Locations";

export function buildMetadata(params: {
  title: string;
  description?: string | null;
  path: string;
  image?: { url: string; width?: number | null; height?: number | null; alt?: string } | null;
  noindex?: boolean;
  type?: "website" | "article";
}): Metadata {
  const description = params.description ? truncate(params.description, 160) : undefined;
  const url = absoluteUrl(params.path);
  const images = params.image
    ? [{ url: absoluteUrl(params.image.url), width: params.image.width ?? undefined, height: params.image.height ?? undefined, alt: params.image.alt ?? params.title }]
    : undefined;
  return {
    title: params.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: params.title,
      description,
      url,
      siteName: SITE_NAME,
      locale: "fr_FR",
      type: params.type ?? "website",
      ...(images ? { images } : {}),
    },
    twitter: { card: images ? "summary_large_image" : "summary", title: params.title, description },
    robots: params.noindex ? { index: false, follow: false } : undefined,
  };
}
