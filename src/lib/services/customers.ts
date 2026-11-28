import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { absoluteUrl, siteUrl } from "@/config/site";
import { sendEmail } from "@/lib/email/send";
import { customerLoginEmail } from "@/lib/email/templates";
import { rateLimit } from "./rate-limit";
import { getSiteSettings } from "./settings";

export const LOGIN_TOKEN_TTL_MS = 15 * 60_000;
export const CUSTOMER_SESSION_TTL_MS = 30 * 86_400_000;

/** Jeton aléatoire (256 bits) ; seule son empreinte est stockée en base. */
function newToken(): string {
  return randomBytes(32).toString("base64url");
}
export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/** Crée un lien de connexion à usage unique pour l'e-mail donné ; renvoie le jeton en clair. */
export async function createLoginToken(email: string, now = new Date()): Promise<string> {
  const raw = newToken();
  await prisma.customerLoginToken.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.customerLoginToken.create({ data: { tokenHash: hashToken(raw), email, expiresAt: new Date(now.getTime() + LOGIN_TOKEN_TTL_MS) } });
  return raw;
}

/**
 * Consomme le jeton (une seule fois, même en cas d'appels simultanés) et
 * renvoie le client, créé à sa première connexion. Null si invalide ou expiré.
 */
export async function consumeLoginToken(raw: string, now = new Date()) {
  if (!raw || raw.length > 100) return null;
  const tokenHash = hashToken(raw);
  const token = await prisma.customerLoginToken.findUnique({ where: { tokenHash } });
  if (!token) return null;
  const { count } = await prisma.customerLoginToken.deleteMany({ where: { tokenHash, expiresAt: { gt: now } } });
  if (count !== 1) return null;
  return prisma.customer.upsert({
    where: { email: token.email },
    create: { email: token.email, lastLoginAt: now },
    update: { lastLoginAt: now },
  });
}

export async function createCustomerSession(customerId: string, now = new Date()) {
  const raw = newToken();
  const expiresAt = new Date(now.getTime() + CUSTOMER_SESSION_TTL_MS);
  await prisma.customerSession.create({ data: { tokenHash: hashToken(raw), customerId, expiresAt } });
  return { raw, expiresAt };
}

export async function getCustomerBySession(raw: string | undefined, now = new Date()) {
  if (!raw || raw.length > 100) return null;
  const session = await prisma.customerSession.findUnique({ where: { tokenHash: hashToken(raw) }, include: { customer: { select: { id: true, email: true } } } });
  return session && session.expiresAt > now ? session.customer : null;
}

export async function revokeCustomerSession(raw: string | undefined) {
  if (raw) await prisma.customerSession.deleteMany({ where: { tokenHash: hashToken(raw) } });
}

/**
 * Envoie un lien de connexion. Réponse identique que l'adresse soit connue ou non :
 * tout visiteur peut créer son espace, qui ne montre que les devis faits avec cette adresse.
 */
export async function requestLoginLink(email: string, ipHash: string | null): Promise<{ allowed: boolean }> {
  const [byIp, byEmail] = await Promise.all([
    rateLimit(`customer-login:ip:${ipHash ?? "unknown"}`, 10, 15 * 60_000),
    rateLimit(`customer-login:email:${hashToken(email)}`, 3, 15 * 60_000),
  ]);
  if (!byIp.allowed || !byEmail.allowed) return { allowed: false };
  const raw = await createLoginToken(email);
  const s = await getSiteSettings();
  const mail = customerLoginEmail({ companyName: s.companyName, siteUrl: siteUrl(), phone: s.phone, email: s.email }, absoluteUrl(`/espace-client/connexion?t=${raw}`));
  await sendEmail({ to: email, ...mail, tag: "customer-login" });
  return { allowed: true };
}

/** Devis rattachés au client par son adresse vérifiée (les e-mails de devis sont stockés en minuscules). */
export async function listCustomerQuotes(email: string) {
  return prisma.quote.findMany({
    where: { email },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      reference: true,
      status: true,
      eventType: true,
      eventStartDate: true,
      eventEndDate: true,
      estimatedTotal: true,
      hasUnpricedItems: true,
      createdAt: true,
      items: { orderBy: { createdAt: "asc" }, select: { id: true, productName: true, quantity: true } },
    },
  });
}
