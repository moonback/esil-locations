import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db/prisma";
import { aboutContentSchema, homepageContentSchema, type AboutContent, type HomepageContent } from "@/lib/validation/admin";

export const DEFAULT_HOMEPAGE: Required<HomepageContent> = {
  heroEyebrow: "Location de matériel événementiel",
  heroTitle: "Votre événement, en grand.",
  heroSubtitle:
    "Sonorisation, éclairage, bornes d'arcade, jeux et décoration : composez votre sélection et recevez un devis personnalisé.",
  introTitle: "Le matériel qui fait vibrer vos événements",
  introText:
    "ESIL Locations accompagne particuliers, entreprises et associations avec du matériel prêt à l'emploi pour leurs soirées, mariages, séminaires et animations.",
  ctaTitle: "Un projet ? Parlons-en.",
  ctaText: "Ajoutez le matériel qui vous intéresse à votre sélection et envoyez votre demande : nous revenons vers vous avec un devis détaillé.",
  stats: [],
};

export type PublicSettings = Awaited<ReturnType<typeof loadSettings>>;

async function loadSettings() {
  const row = await prisma.siteSettings.findUnique({ where: { id: "default" } });
  const homepageParsed = homepageContentSchema.safeParse(row?.homepage ?? {});
  const aboutParsed = aboutContentSchema.safeParse(row?.about ?? {});
  const hp: HomepageContent = homepageParsed.success ? homepageParsed.data : { stats: [] };
  const homepage: Required<HomepageContent> = {
    heroEyebrow: hp.heroEyebrow ?? DEFAULT_HOMEPAGE.heroEyebrow,
    heroTitle: hp.heroTitle ?? DEFAULT_HOMEPAGE.heroTitle,
    heroSubtitle: hp.heroSubtitle ?? DEFAULT_HOMEPAGE.heroSubtitle,
    introTitle: hp.introTitle ?? DEFAULT_HOMEPAGE.introTitle,
    introText: hp.introText ?? DEFAULT_HOMEPAGE.introText,
    ctaTitle: hp.ctaTitle ?? DEFAULT_HOMEPAGE.ctaTitle,
    ctaText: hp.ctaText ?? DEFAULT_HOMEPAGE.ctaText,
    stats: hp.stats,
  };
  const about: Partial<AboutContent> = aboutParsed.success ? aboutParsed.data : {};
  return {
    companyName: row?.companyName ?? "ESIL Locations",
    tagline: row?.tagline ?? null,
    phone: row?.phone ?? null,
    email: row?.email ?? null,
    notificationEmail: row?.notificationEmail ?? null,
    addressLine: row?.addressLine ?? null,
    postalCode: row?.postalCode ?? null,
    city: row?.city ?? null,
    country: row?.country ?? "France",
    openingHours: row?.openingHours ?? null,
    serviceArea: row?.serviceArea ?? null,
    legalName: row?.legalName ?? null,
    siret: row?.siret ?? null,
    vatNumber: row?.vatNumber ?? null,
    social: {
      facebook: row?.facebookUrl ?? null,
      instagram: row?.instagramUrl ?? null,
      tiktok: row?.tiktokUrl ?? null,
      linkedin: row?.linkedinUrl ?? null,
    },
    defaultMetaTitle: row?.defaultMetaTitle ?? null,
    defaultMetaDescription: row?.defaultMetaDescription ?? null,
    priceDisplayNote: row?.priceDisplayNote ?? "Tarifs indicatifs, hors livraison et installation. Le devis final fait foi.",
    heroImageUrl: row?.heroImageUrl ?? null,
    homepage,
    about,
  };
}

/** Réglages publics (mis en cache le temps d'une requête). */
export const getSiteSettings = cache(loadSettings);

/** Destinataire des notifications internes : réglage BO > variable d'environnement. */
export async function getNotificationRecipient(): Promise<string | null> {
  const s = await getSiteSettings();
  return s.notificationEmail || process.env.EMAIL_NOTIFICATION_TO || s.email || null;
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
