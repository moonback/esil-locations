import { z } from "zod";

/** Chaîne nettoyée ; "" → undefined pour les champs optionnels. */
export const trimmed = (max: number) => z.string().trim().max(max, `${max} caractères maximum`);

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères maximum`)
    .optional()
    .transform((v) => (v ? v : undefined));

export const requiredText = (label: string, max: number, min = 1) =>
  z
    .string({ error: `${label} est requis` })
    .trim()
    .min(min, min > 1 ? `${label} : ${min} caractères minimum` : `${label} est requis`)
    .max(max, `${label} : ${max} caractères maximum`);

export const emailSchema = z
  .string({ error: "L'adresse e-mail est requise" })
  .trim()
  .toLowerCase()
  .max(254, "Adresse e-mail trop longue")
  .pipe(z.email("Adresse e-mail invalide"));

/** Téléphone : 9 à 15 chiffres, séparateurs usuels tolérés. */
export const phoneSchema = z
  .string({ error: "Le téléphone est requis" })
  .trim()
  .max(25, "Numéro trop long")
  .refine((v) => /^\+?[0-9 ().-]+$/.test(v) && (v.match(/\d/g)?.length ?? 0) >= 9 && (v.match(/\d/g)?.length ?? 0) <= 15, {
    message: "Numéro de téléphone invalide",
  });

export const postalCodeSchema = z
  .string({ error: "Le code postal est requis" })
  .trim()
  .regex(/^(?:0[1-9]|[1-8]\d|9[0-8])\d{3}$/, "Code postal français invalide (5 chiffres)");

export const isoDaySchema = z
  .string({ error: "La date est requise" })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide")
  .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), {
    message: "Date invalide",
  });

export const idSchema = z.string().trim().min(1).max(40).regex(/^[a-z0-9]+$/i, "Identifiant invalide");

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Le slug est requis")
  .max(100, "Slug trop long")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug invalide : lettres minuscules, chiffres et tirets uniquement");

/** Montant décimal positif saisi en texte ("12,50") ; "" → null. */
export const moneyInputSchema = z
  .string()
  .optional()
  .transform((v) => (v ?? "").trim().replace(/\s/g, "").replace(",", "."))
  .refine((v) => v === "" || /^\d{1,8}(\.\d{1,2})?$/.test(v), { message: "Montant invalide (ex. 45 ou 45,50)" })
  .transform((v) => (v === "" ? null : v));

export const checkbox = z
  .union([z.boolean(), z.literal("on"), z.literal("true"), z.literal("false"), z.literal("")])
  .optional()
  .transform((v) => v === true || v === "on" || v === "true");
