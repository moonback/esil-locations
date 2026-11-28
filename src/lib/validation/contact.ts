import { z } from "zod";
import { emailSchema, phoneSchema, requiredText } from "./common";

export const CONTACT_SUBJECTS = ["Demande d'information", "Disponibilité d'un produit", "Partenariat", "Autre"] as const;

export const contactSchema = z.object({
  name: requiredText("Le nom", 120, 2),
  email: emailSchema,
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(phoneSchema.optional()),
  subject: z.enum(CONTACT_SUBJECTS, { error: "Choisissez un sujet" }),
  message: requiredText("Le message", 5000, 10),
  consent: z.literal(true, { error: "Votre accord est nécessaire pour traiter le message" }),
  website: z.string().max(0, "Requête invalide").optional(),
  formToken: z.string().max(200).optional(),
});

export type ContactInput = z.input<typeof contactSchema>;
