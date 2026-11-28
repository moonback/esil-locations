"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { sanitizeRichText } from "@/lib/security/sanitize";
import { audit } from "@/lib/services/audit";
import { MediaError, deleteStoredFile, storeUploadedFile } from "@/lib/services/media";
import { createUser, deleteUser, updateUser } from "@/lib/services/users";
import { aboutContentSchema, homepageContentSchema, pageSchema, settingsSchema, userCreateSchema, userUpdateSchema } from "@/lib/validation/admin";
import { idSchema, slugSchema } from "@/lib/validation/common";
import { formDataToObject, guarded, zodFieldErrors, type ActionState } from "./helpers";

// --- Messages de contact ------------------------------------------------------

export async function setMessageStatusAction(messageId: string, status: "READ" | "ARCHIVED" | "NEW", _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("messages:view", async () => {
    idSchema.parse(messageId);
    await prisma.contactMessage.update({ where: { id: messageId }, data: { status } });
    return { ok: true, message: null };
  });
}

export async function deleteMessageAction(messageId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("settings:manage", async (user) => {
    idSchema.parse(messageId);
    await prisma.contactMessage.delete({ where: { id: messageId } });
    await audit({ userId: user.id, action: "message.delete", entityType: "ContactMessage", entityId: messageId });
    return { ok: true, message: "Message supprimé." };
  });
}

// --- Contenus -----------------------------------------------------------------

export async function saveHomepageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("content:manage", async (user) => {
    const raw = formDataToObject(formData, ["statValue", "statLabel"]);
    const values = (raw.statValue as string[]) ?? [];
    const labels = (raw.statLabel as string[]) ?? [];
    const stats = values.map((v, i) => ({ value: v.trim(), label: (labels[i] ?? "").trim() })).filter((s) => s.value && s.label);
    const parsed = homepageContentSchema.safeParse({ ...raw, stats });
    if (!parsed.success) return { ok: false, message: "Certains champs sont à corriger.", fieldErrors: zodFieldErrors(parsed.error) };
    await prisma.siteSettings.upsert({ where: { id: "default" }, update: { homepage: parsed.data as Prisma.InputJsonValue }, create: { id: "default", homepage: parsed.data as Prisma.InputJsonValue } });
    await audit({ userId: user.id, action: "content.homepage", entityType: "SiteSettings" });
    revalidatePath("/", "layout");
    return { ok: true, message: "Page d'accueil enregistrée." };
  });
}

export async function saveAboutAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("content:manage", async (user) => {
    const parsed = aboutContentSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "Certains champs sont à corriger.", fieldErrors: zodFieldErrors(parsed.error) };
    const data = { ...parsed.data, body: parsed.data.body ? sanitizeRichText(parsed.data.body) : undefined };
    await prisma.siteSettings.upsert({ where: { id: "default" }, update: { about: data as Prisma.InputJsonValue }, create: { id: "default", about: data as Prisma.InputJsonValue } });
    await audit({ userId: user.id, action: "content.about", entityType: "SiteSettings" });
    revalidatePath("/", "layout");
    return { ok: true, message: "Page À propos enregistrée." };
  });
}

export async function savePageAction(slug: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("content:manage", async (user) => {
    slugSchema.parse(slug);
    const parsed = pageSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "Certains champs sont à corriger.", fieldErrors: zodFieldErrors(parsed.error) };
    const data = { title: parsed.data.title, content: sanitizeRichText(parsed.data.content ?? ""), metaDescription: parsed.data.metaDescription ?? null, isPublished: parsed.data.isPublished, needsReview: parsed.data.needsReview };
    await prisma.page.upsert({ where: { slug }, update: data, create: { slug, ...data } });
    await audit({ userId: user.id, action: "content.page", entityType: "Page", entityId: slug });
    revalidatePath(`/${slug}`);
    return { ok: true, message: "Page enregistrée." };
  });
}

// --- Réglages -----------------------------------------------------------------

export async function saveSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("settings:manage", async (user) => {
    const parsed = settingsSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "Certains champs sont à corriger.", fieldErrors: zodFieldErrors(parsed.error) };
    const d = parsed.data;
    const data = {
      companyName: d.companyName,
      tagline: d.tagline ?? null,
      phone: d.phone ?? null,
      email: d.email ?? null,
      notificationEmail: d.notificationEmail ?? null,
      addressLine: d.addressLine ?? null,
      postalCode: d.postalCode ?? null,
      city: d.city ?? null,
      openingHours: d.openingHours ?? null,
      serviceArea: d.serviceArea ?? null,
      legalName: d.legalName ?? null,
      siret: d.siret ?? null,
      vatNumber: d.vatNumber ?? null,
      facebookUrl: d.facebookUrl ?? null,
      instagramUrl: d.instagramUrl ?? null,
      tiktokUrl: d.tiktokUrl ?? null,
      linkedinUrl: d.linkedinUrl ?? null,
      defaultMetaTitle: d.defaultMetaTitle ?? null,
      defaultMetaDescription: d.defaultMetaDescription ?? null,
      priceDisplayNote: d.priceDisplayNote ?? null,
    };
    await prisma.siteSettings.upsert({ where: { id: "default" }, update: data, create: { id: "default", ...data } });
    await audit({ userId: user.id, action: "settings.update", entityType: "SiteSettings" });
    revalidatePath("/", "layout");
    return { ok: true, message: "Réglages enregistrés." };
  });
}

export async function uploadHeroImageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("content:manage", async () => {
    const file = formData.get("file");
    if (!(file instanceof File) || !file.size) return { ok: false, message: "Choisissez une image." };
    try {
      const stored = await storeUploadedFile(file, "site");
      const previous = await prisma.siteSettings.findUnique({ where: { id: "default" }, select: { heroImageUrl: true } });
      await prisma.siteSettings.upsert({ where: { id: "default" }, update: { heroImageUrl: stored.url }, create: { id: "default", heroImageUrl: stored.url } });
      if (previous?.heroImageUrl?.startsWith("/media/")) await deleteStoredFile(previous.heroImageUrl.slice("/media/".length));
    } catch (error) {
      if (error instanceof MediaError) return { ok: false, message: error.message };
      throw error;
    }
    revalidatePath("/", "layout");
    return { ok: true, message: "Visuel d'accueil mis à jour." };
  });
}

export async function removeHeroImageAction(_prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("content:manage", async () => {
    const previous = await prisma.siteSettings.findUnique({ where: { id: "default" }, select: { heroImageUrl: true } });
    await prisma.siteSettings.update({ where: { id: "default" }, data: { heroImageUrl: null } });
    if (previous?.heroImageUrl?.startsWith("/media/")) await deleteStoredFile(previous.heroImageUrl.slice("/media/".length));
    revalidatePath("/", "layout");
    return { ok: true, message: "Visuel retiré." };
  });
}

// --- Utilisateurs -------------------------------------------------------------

export async function createUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("users:manage", async (user) => {
    const parsed = userCreateSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "Certains champs sont à corriger.", fieldErrors: zodFieldErrors(parsed.error) };
    const created = await createUser(parsed.data);
    await audit({ userId: user.id, action: "user.create", entityType: "User", entityId: created.id, details: { role: parsed.data.role } });
    return { ok: true, message: "Compte créé." };
  });
}

export async function updateUserAction(userId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("users:manage", async (user) => {
    idSchema.parse(userId);
    const parsed = userUpdateSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "Certains champs sont à corriger.", fieldErrors: zodFieldErrors(parsed.error) };
    if (userId === user.id && (!parsed.data.isActive || parsed.data.role !== "ADMIN")) {
      return { ok: false, message: "Vous ne pouvez pas retirer vos propres droits d'administrateur." };
    }
    await updateUser(userId, parsed.data);
    await audit({ userId: user.id, action: "user.update", entityType: "User", entityId: userId, details: { role: parsed.data.role, isActive: parsed.data.isActive, passwordChanged: Boolean(parsed.data.password) } });
    return { ok: true, message: "Compte mis à jour." };
  });
}

export async function deleteUserAction(userId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("users:manage", async (user) => {
    idSchema.parse(userId);
    await deleteUser(userId, user.id);
    await audit({ userId: user.id, action: "user.delete", entityType: "User", entityId: userId });
    return { ok: true, message: "Compte supprimé." };
  });
}

export async function changeOwnPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded("dashboard:view", async (user) => {
    const { passwordSchema } = await import("@/lib/validation/admin");
    const parsed = z.object({ current: z.string().min(1), password: passwordSchema }).safeParse(formDataToObject(formData));
    if (!parsed.success) return { ok: false, message: "Mot de passe invalide.", fieldErrors: zodFieldErrors(parsed.error) };
    const { verifyPassword, hashPassword } = await import("@/lib/auth/password");
    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(parsed.data.current, row.passwordHash))) return { ok: false, message: "Mot de passe actuel incorrect.", fieldErrors: { current: "Incorrect" } };
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(parsed.data.password) } });
    await audit({ userId: user.id, action: "user.password", entityType: "User", entityId: user.id });
    return { ok: true, message: "Mot de passe modifié." };
  });
}
