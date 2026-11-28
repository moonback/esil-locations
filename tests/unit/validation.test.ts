import { describe, expect, it } from "vitest";
import { contactSchema } from "@/lib/validation/contact";
import { buildQuoteRequestSchema } from "@/lib/validation/quote";
import { productSchema, redirectSchema, settingsSchema, userCreateSchema } from "@/lib/validation/admin";

const TODAY = "2026-11-28";
const schema = buildQuoteRequestSchema(TODAY);
const valid = {
  firstName: "Camille",
  lastName: "Martin",
  company: "",
  email: "Camille.Martin@Example.com ",
  phone: "06 12 34 56 78",
  eventType: "Mariage",
  eventStartDate: "2027-06-12",
  eventEndDate: "2027-06-13",
  deliveryAddress: "12 rue des Fêtes",
  city: "Limay",
  postalCode: "78520",
  comments: "",
  additionalInfo: "",
  items: [{ productId: "cabc123", quantity: 2 }],
  consent: true,
  website: "",
  formToken: "x",
};

const issuesOf = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));

describe("demande de devis (schéma partagé client/serveur)", () => {
  it("accepte une demande complète et normalise l'e-mail", () => {
    const r = schema.safeParse(valid);
    expect(r.success).toBe(true);
    expect(r.data?.email).toBe("camille.martin@example.com");
    expect(r.data?.company).toBeUndefined();
  });

  it("refuse une date de début passée et une fin avant le début", () => {
    const r = schema.safeParse({ ...valid, eventStartDate: "2026-11-27", eventEndDate: "2026-11-26" });
    const issues = issuesOf(r);
    expect(issues.eventStartDate).toMatch(/passée/);
    expect(issues.eventEndDate).toMatch(/suivre/);
  });

  it("accepte un événement le jour même et sur une seule journée", () => {
    expect(schema.safeParse({ ...valid, eventStartDate: TODAY, eventEndDate: TODAY }).success).toBe(true);
  });

  it("refuse les dates invalides (30 février)", () => {
    expect(schema.safeParse({ ...valid, eventStartDate: "2027-02-30" }).success).toBe(false);
  });

  it("exige au moins un produit et refuse les doublons", () => {
    expect(issuesOf(schema.safeParse({ ...valid, items: [] })).items).toMatch(/vide/);
    const dup = schema.safeParse({ ...valid, items: [{ productId: "a1", quantity: 1 }, { productId: "a1", quantity: 3 }] });
    expect(issuesOf(dup)["items.1.productId"]).toMatch(/double/);
  });

  it("borne les quantités et refuse les identifiants suspects", () => {
    expect(schema.safeParse({ ...valid, items: [{ productId: "abc", quantity: 0 }] }).success).toBe(false);
    expect(schema.safeParse({ ...valid, items: [{ productId: "abc", quantity: 1000 }] }).success).toBe(false);
    expect(schema.safeParse({ ...valid, items: [{ productId: "abc' OR 1=1", quantity: 1 }] }).success).toBe(false);
  });

  it("ignore tout montant envoyé par le navigateur (champ non déclaré)", () => {
    const r = schema.safeParse({ ...valid, items: [{ productId: "abc", quantity: 1, unitPrice: 0.01 }], estimatedTotal: 1 });
    expect(r.success).toBe(true);
    expect(r.data?.items[0]).toEqual({ productId: "abc", quantity: 1 });
    expect(r.data).not.toHaveProperty("estimatedTotal");
  });

  it("valide téléphone et code postal français", () => {
    expect(issuesOf(schema.safeParse({ ...valid, phone: "123" })).phone).toBeDefined();
    expect(issuesOf(schema.safeParse({ ...valid, postalCode: "7852" })).postalCode).toBeDefined();
    expect(schema.safeParse({ ...valid, phone: "+33 6 12 34 56 78" }).success).toBe(true);
  });

  it("refuse si le pot de miel est rempli ou sans consentement", () => {
    expect(issuesOf(schema.safeParse({ ...valid, website: "http://spam" })).website).toBeDefined();
    expect(issuesOf(schema.safeParse({ ...valid, consent: false })).consent).toBeDefined();
  });

  it("refuse les événements trop lointains ou trop longs", () => {
    expect(schema.safeParse({ ...valid, eventStartDate: "2029-12-01", eventEndDate: "2029-12-02" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, eventEndDate: "2028-12-01" }).success).toBe(false);
  });
});

describe("formulaire de contact", () => {
  it("valide un message et rend le téléphone facultatif", () => {
    const r = contactSchema.safeParse({ name: "Léa", email: "lea@example.com", phone: "", subject: "Autre", message: "Bonjour, une question.", consent: true });
    expect(r.success).toBe(true);
    expect(r.data?.phone).toBeUndefined();
  });
  it("refuse un message trop court", () => {
    expect(contactSchema.safeParse({ name: "Léa", email: "lea@example.com", subject: "Autre", message: "court", consent: true }).success).toBe(false);
  });
});

describe("schémas d'administration", () => {
  const base = { name: "Enceinte", priceUnit: "FLAT", status: "DRAFT", priceAmount: "45,50", salePriceAmount: "", depositAmount: "" };
  it("convertit les montants saisis à la française", () => {
    const r = productSchema.safeParse(base);
    expect(r.success).toBe(true);
    expect(r.data?.priceAmount).toBe("45.50");
    expect(r.data?.salePriceAmount).toBeNull();
    expect(r.data?.isAvailable).toBe(false);
  });
  it("refuse un tarif promo supérieur au tarif normal", () => {
    expect(productSchema.safeParse({ ...base, salePriceAmount: "50" }).success).toBe(false);
  });
  it("refuse un slug invalide", () => {
    expect(productSchema.safeParse({ ...base, slug: "Mon Slug!" }).success).toBe(false);
  });
  it("normalise une ancienne URL complète en chemin", () => {
    const r = redirectSchema.safeParse({ fromPath: "https://esil-locations.com/boutique/?x=1", toPath: "/catalogue" });
    expect(r.data?.fromPath).toBe("/boutique/?x=1");
    expect(redirectSchema.safeParse({ fromPath: "//evil.com", toPath: "/" }).success).toBe(false);
  });
  it("exige des URL https pour les réseaux sociaux", () => {
    expect(settingsSchema.safeParse({ companyName: "ESIL", facebookUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(settingsSchema.safeParse({ companyName: "ESIL", facebookUrl: "https://facebook.com/esil" }).success).toBe(true);
  });
  it("impose un mot de passe robuste", () => {
    expect(userCreateSchema.safeParse({ name: "Jo", email: "jo@x.fr", role: "EDITOR", password: "motdepasse" }).success).toBe(false);
    expect(userCreateSchema.safeParse({ name: "Jo", email: "jo@x.fr", role: "EDITOR", password: "MotDePasse2026" }).success).toBe(true);
  });
});
