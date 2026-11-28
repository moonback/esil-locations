/** Constantes métier partagées (client + serveur). */

export const EVENT_TYPES = [
  "Mariage",
  "Anniversaire",
  "Soirée privée",
  "Événement d'entreprise / séminaire",
  "Salon / exposition",
  "Concert / spectacle",
  "Fête associative / municipale",
  "Arbre de Noël / fin d'année",
  "Autre",
] as const;

export const PRICE_UNIT_LABELS = {
  PER_DAY: "/ jour",
  PER_WEEKEND: "/ week-end",
  PER_EVENT: "/ événement",
  PER_WEEK: "/ semaine",
  FLAT: "/ location",
} as const;

export type PriceUnitKey = keyof typeof PRICE_UNIT_LABELS;
export const PRICE_UNITS = Object.keys(PRICE_UNIT_LABELS) as PriceUnitKey[];

export const QUOTE_STATUS_LABELS = {
  NEW: "Nouvelle demande",
  IN_PROGRESS: "En cours de traitement",
  QUOTE_SENT: "Devis envoyé",
  ACCEPTED: "Accepté",
  REJECTED: "Refusé",
  CLOSED: "Clôturé",
} as const;

export type QuoteStatusKey = keyof typeof QUOTE_STATUS_LABELS;
export const QUOTE_STATUSES = Object.keys(QUOTE_STATUS_LABELS) as QuoteStatusKey[];

export const PRODUCT_STATUS_LABELS = {
  DRAFT: "Brouillon",
  PUBLISHED: "Publié",
  ARCHIVED: "Archivé",
} as const;

export const ROLE_LABELS = { ADMIN: "Administrateur", EDITOR: "Éditeur" } as const;

export const CART_MAX_LINES = 60;
export const CART_MAX_QUANTITY = 999;
export const CATALOG_PAGE_SIZE = 24;
export const MAX_RENTAL_DAYS = 365;
export const MAX_BOOKING_HORIZON_DAYS = 365 * 2;
// shortcut: tampon fixe entre deux locations, à rendre réglable dans le back-office une fois la décision D4 (ROADMAP) prise.
export const RESERVATION_BUFFER_DAYS = 0;
// shortcut: taux unique (points de base, 2000 = 20 %) sur des tarifs TTC ; passer à Product.vatRate si un taux réduit apparaît ou selon D2 (HT pros).
export const VAT_RATE_BP = 2000;

export const RESERVATION_STATUS_LABELS = { PENDING: "En attente", CONFIRMED: "Confirmée", CANCELLED: "Annulée" } as const;
export const RESERVATION_SOURCE_LABELS = { QUOTE: "Demande de devis", MANUAL: "Réservation manuelle", MAINTENANCE: "Maintenance / indisponibilité" } as const;
export type ReservationSourceKey = keyof typeof RESERVATION_SOURCE_LABELS;

/** Pages éditoriales gérées dans le back-office. */
export const EDITORIAL_PAGES = [
  { slug: "mentions-legales", title: "Mentions légales" },
  { slug: "politique-de-confidentialite", title: "Politique de confidentialité" },
  { slug: "conditions-generales-de-location", title: "Conditions générales de location" },
] as const;
