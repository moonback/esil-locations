import { z } from "zod";
import { CART_MAX_LINES, CART_MAX_QUANTITY, EVENT_TYPES, MAX_BOOKING_HORIZON_DAYS, MAX_RENTAL_DAYS } from "@/config/business";
import { emailSchema, idSchema, isoDaySchema, optionalText, phoneSchema, postalCodeSchema, requiredText } from "./common";

export const quoteItemInputSchema = z.object({
  productId: idSchema,
  quantity: z.coerce
    .number({ error: "Quantité invalide" })
    .int("Quantité invalide")
    .min(1, "Quantité minimale : 1")
    .max(CART_MAX_QUANTITY, `Quantité maximale : ${CART_MAX_QUANTITY}`),
});

const DAY_MS = 86_400_000;

/** Fabrique du schéma : `today` injectable pour des tests déterministes. */
export function buildQuoteRequestSchema(today: string) {
  const todayMs = new Date(`${today}T00:00:00Z`).getTime();
  return z
    .object({
      firstName: requiredText("Le prénom", 80),
      lastName: requiredText("Le nom", 80),
      company: optionalText(120),
      email: emailSchema,
      phone: phoneSchema,
      eventType: z.enum(EVENT_TYPES, { error: "Choisissez un type d'événement" }),
      eventStartDate: isoDaySchema,
      eventEndDate: isoDaySchema,
      deliveryAddress: requiredText("L'adresse de livraison", 200, 5),
      city: requiredText("La ville", 100, 2),
      postalCode: postalCodeSchema,
      comments: optionalText(3000),
      additionalInfo: optionalText(3000),
      items: z
        .array(quoteItemInputSchema)
        .min(1, "Votre sélection est vide : ajoutez au moins un produit")
        .max(CART_MAX_LINES, `${CART_MAX_LINES} produits maximum par demande`),
      consent: z.literal(true, { error: "Votre accord est nécessaire pour traiter la demande" }),
      // Anti-spam : champ invisible qui doit rester vide + jeton horodaté signé
      website: z.string().max(0, "Requête invalide").optional(),
      formToken: z.string().max(200).optional(),
    })
    .superRefine((data, ctx) => {
      const start = new Date(`${data.eventStartDate}T00:00:00Z`).getTime();
      const end = new Date(`${data.eventEndDate}T00:00:00Z`).getTime();
      if (Number.isNaN(start) || Number.isNaN(end)) return;
      if (start < todayMs) {
        ctx.addIssue({ code: "custom", path: ["eventStartDate"], message: "La date de début ne peut pas être passée" });
      }
      if (start > todayMs + MAX_BOOKING_HORIZON_DAYS * DAY_MS) {
        ctx.addIssue({ code: "custom", path: ["eventStartDate"], message: "Date trop éloignée : contactez-nous directement" });
      }
      if (end < start) {
        ctx.addIssue({ code: "custom", path: ["eventEndDate"], message: "La date de fin doit suivre la date de début" });
      } else if ((end - start) / DAY_MS > MAX_RENTAL_DAYS) {
        ctx.addIssue({ code: "custom", path: ["eventEndDate"], message: "Durée trop longue : contactez-nous directement" });
      }
      const ids = new Set<string>();
      data.items.forEach((item, index) => {
        if (ids.has(item.productId)) {
          ctx.addIssue({ code: "custom", path: ["items", index, "productId"], message: "Produit en double dans la sélection" });
        }
        ids.add(item.productId);
      });
    });
}

export type QuoteRequestInput = z.input<ReturnType<typeof buildQuoteRequestSchema>>;
export type QuoteRequest = z.output<ReturnType<typeof buildQuoteRequestSchema>>;
