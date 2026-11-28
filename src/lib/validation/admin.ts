import { z } from "zod";
import { PRICE_UNITS, QUOTE_STATUSES } from "@/config/business";
import { checkbox, emailSchema, idSchema, isoDaySchema, moneyInputSchema, optionalText, requiredText, slugSchema } from "./common";

const optionalSlug = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined))
  .pipe(slugSchema.optional());

const optionalId = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined))
  .pipe(idSchema.optional());

const optionalInt = (min: number, max: number) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === undefined || v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= min && v <= max), { message: `Nombre entier entre ${min} et ${max}` });

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((v) => (v ? v : undefined))
  .refine((v) => v === undefined || /^https:\/\/[^\s]+$/i.test(v), { message: "URL https:// invalide" });

export const productSchema = z.object({
  name: requiredText("Le nom", 200, 2),
  slug: optionalSlug,
  reference: optionalText(60),
  shortDescription: optionalText(1000),
  description: optionalText(100_000),
  additionalInfo: optionalText(20_000),
  priceAmount: moneyInputSchema,
  salePriceAmount: moneyInputSchema,
  priceUnit: z.enum(PRICE_UNITS),
  priceNote: optionalText(160),
  depositAmount: moneyInputSchema,
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  isAvailable: checkbox,
  isFeatured: checkbox,
  stockQuantity: optionalInt(1, 100_000),
  categoryId: optionalId,
  metaTitle: optionalText(70),
  metaDescription: optionalText(170),
  tags: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 30),
    ),
  relatedIds: z
    .array(idSchema)
    .max(12, "12 produits associés maximum")
    .optional()
    .transform((v) => v ?? []),
}).superRefine((d, ctx) => {
  if (d.salePriceAmount !== null && d.priceAmount === null) {
    ctx.addIssue({ code: "custom", path: ["salePriceAmount"], message: "Renseignez d'abord le tarif normal" });
  }
  if (d.salePriceAmount !== null && d.priceAmount !== null && Number(d.salePriceAmount) >= Number(d.priceAmount)) {
    ctx.addIssue({ code: "custom", path: ["salePriceAmount"], message: "Le tarif promotionnel doit être inférieur au tarif normal" });
  }
});
export type ProductFormValues = z.output<typeof productSchema>;

export const categorySchema = z.object({
  name: requiredText("Le nom", 120, 2),
  slug: optionalSlug,
  description: optionalText(2000),
  seoContent: optionalText(20_000),
  metaTitle: optionalText(70),
  metaDescription: optionalText(170),
  position: optionalInt(0, 10_000).transform((v) => v ?? 0),
  isVisible: checkbox,
  parentId: optionalId,
});
export type CategoryFormValues = z.output<typeof categorySchema>;

export const quoteStatusSchema = z.object({
  status: z.enum(QUOTE_STATUSES),
  comment: optionalText(1000),
  notifyCustomer: checkbox,
});

export const quoteNoteSchema = z.object({ body: requiredText("La note", 5000) });

export const homepageContentSchema = z.object({
  heroEyebrow: optionalText(80),
  heroTitle: optionalText(160),
  heroSubtitle: optionalText(400),
  introTitle: optionalText(160),
  introText: optionalText(2000),
  ctaTitle: optionalText(160),
  ctaText: optionalText(600),
  stats: z
    .array(z.object({ value: requiredText("La valeur", 20), label: requiredText("Le libellé", 60) }))
    .max(4)
    .optional()
    .transform((v) => v ?? []),
});
export type HomepageContent = Partial<Omit<z.output<typeof homepageContentSchema>, "stats">> & { stats: { value: string; label: string }[] };

export const aboutContentSchema = z.object({
  title: optionalText(160),
  intro: optionalText(1000),
  body: optionalText(20_000),
});
export type AboutContent = z.output<typeof aboutContentSchema>;

export const settingsSchema = z.object({
  companyName: requiredText("Le nom commercial", 120),
  tagline: optionalText(160),
  phone: optionalText(30),
  email: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(emailSchema.optional()),
  notificationEmail: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(emailSchema.optional()),
  addressLine: optionalText(200),
  postalCode: optionalText(10),
  city: optionalText(100),
  openingHours: optionalText(500),
  serviceArea: optionalText(600),
  legalName: optionalText(160),
  siret: optionalText(20),
  vatNumber: optionalText(20),
  facebookUrl: optionalUrl,
  instagramUrl: optionalUrl,
  tiktokUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  defaultMetaTitle: optionalText(70),
  defaultMetaDescription: optionalText(170),
  priceDisplayNote: optionalText(240),
});

export const pageSchema = z.object({
  title: requiredText("Le titre", 160),
  content: optionalText(200_000),
  metaDescription: optionalText(170),
  isPublished: checkbox,
  needsReview: checkbox,
});

const passwordSchema = z
  .string()
  .min(12, "12 caractères minimum")
  .max(128, "128 caractères maximum")
  .refine((v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v), {
    message: "Le mot de passe doit contenir minuscules, majuscules et chiffres",
  });

export const userCreateSchema = z.object({
  name: requiredText("Le nom", 120, 2),
  email: emailSchema,
  role: z.enum(["ADMIN", "EDITOR"]),
  password: passwordSchema,
});

export const userUpdateSchema = z.object({
  name: requiredText("Le nom", 120, 2),
  role: z.enum(["ADMIN", "EDITOR"]),
  isActive: checkbox,
  password: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(passwordSchema.optional()),
});

export { passwordSchema };

const pathSchema = z
  .string()
  .trim()
  .max(500)
  .transform((v) => {
    try {
      // Accepte une URL complète de l'ancien site et n'en garde que le chemin.
      const url = /^https?:\/\//i.test(v) ? new URL(v) : null;
      return url ? url.pathname + url.search : v;
    } catch {
      return v;
    }
  })
  .refine((v) => v.startsWith("/") && !v.startsWith("//"), { message: "Le chemin doit commencer par /" });

export const redirectSchema = z.object({
  fromPath: pathSchema,
  toPath: pathSchema,
  statusCode: z.coerce.number().refine((v) => v === 301 || v === 302, { message: "301 ou 302" }).default(301),
  note: optionalText(200),
});

/** Réservation saisie dans le back-office (téléphone, salon) ou indisponibilité (maintenance). */
export const reservationSchema = z
  .object({
    source: z.enum(["MANUAL", "MAINTENANCE"], { error: "Type invalide" }),
    quantity: z.coerce.number({ error: "Quantité invalide" }).int("Quantité invalide").min(1, "Quantité minimale : 1").max(999, "Quantité maximale : 999"),
    startDate: isoDaySchema,
    endDate: isoDaySchema,
    note: optionalText(300),
  })
  .refine((v) => v.endDate >= v.startDate, { path: ["endDate"], message: "La date de fin doit suivre la date de début" });
