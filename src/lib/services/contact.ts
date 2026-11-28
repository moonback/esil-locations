import "server-only";
import { prisma } from "@/lib/db/prisma";
import { absoluteUrl, siteUrl } from "@/config/site";
import { sendEmail } from "@/lib/email/send";
import { contactAdminEmail } from "@/lib/email/templates";
import { stripTags } from "@/lib/security/sanitize";
import { type z } from "zod";
import { type contactSchema } from "@/lib/validation/contact";
import { getNotificationRecipient, getSiteSettings } from "./settings";

export async function createContactMessage(input: z.output<typeof contactSchema>, ipHash: string | null) {
  const message = await prisma.contactMessage.create({
    data: {
      name: stripTags(input.name),
      email: input.email,
      phone: input.phone ?? null,
      subject: input.subject,
      message: stripTags(input.message),
      consentAt: new Date(),
      ipHash,
    },
  });
  const [settings, to] = await Promise.all([getSiteSettings(), getNotificationRecipient()]);
  if (to) {
    const mail = contactAdminEmail(
      { companyName: settings.companyName, siteUrl: siteUrl(), phone: settings.phone, email: settings.email },
      { name: message.name, email: message.email, phone: message.phone, subject: message.subject, message: message.message },
      absoluteUrl(`/admin/messages`),
    );
    await sendEmail({ to, ...mail, replyTo: message.email, tag: "contact-admin" });
  }
  return message;
}
