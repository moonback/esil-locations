import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { maskEmail } from "@/lib/utils/text";

export type EmailMessage = { to: string; subject: string; html: string; text: string; replyTo?: string; tag?: string };
export type EmailResult = { ok: boolean; provider: string; id?: string; error?: string };

type Provider = "console" | "resend" | "smtp";

function provider(): Provider {
  const p = (process.env.EMAIL_PROVIDER || "console").toLowerCase();
  return p === "resend" || p === "smtp" ? p : "console";
}

function from(): string {
  return process.env.EMAIL_FROM || "ESIL Locations <no-reply@localhost>";
}

async function sendWithResend(msg: EmailMessage): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, provider: "resend", error: "RESEND_API_KEY manquant" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: from(),
      to: [msg.to],
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
      ...(msg.tag ? { tags: [{ name: "type", value: msg.tag }] } : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return { ok: false, provider: "resend", error: `HTTP ${res.status}` };
  const body = (await res.json().catch(() => ({}))) as { id?: string };
  return { ok: true, provider: "resend", id: body.id };
}

async function sendWithSmtp(msg: EmailMessage): Promise<EmailResult> {
  const nodemailer = await import("nodemailer");
  const host = process.env.SMTP_HOST;
  if (!host) return { ok: false, provider: "smtp", error: "SMTP_HOST manquant" };
  const transport = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || "" } : undefined,
  });
  const info = await transport.sendMail({ from: from(), to: msg.to, subject: msg.subject, html: msg.html, text: msg.text, replyTo: msg.replyTo });
  return { ok: true, provider: "smtp", id: info.messageId };
}

/**
 * Mode console (développement) : rien n'est envoyé. On journalise uniquement des
 * métadonnées non sensibles, et hors production on dépose le message dans
 * storage/outbox/ pour pouvoir le relire.
 */
async function sendWithConsole(msg: EmailMessage): Promise<EmailResult> {
  console.info(`[email:console] type=${msg.tag ?? "-"} to=${maskEmail(msg.to)} subject="${msg.subject}"`);
  if (process.env.NODE_ENV !== "production") {
    try {
      const dir = path.resolve("storage/outbox");
      await mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
      const file = `${new Date().toISOString().replace(/[:.]/g, "-")}-${msg.tag ?? "mail"}.html`;
      await writeFile(/*turbopackIgnore: true*/ path.join(dir, file), `<!-- To: ${msg.to} | Subject: ${msg.subject} -->\n${msg.html}`);
    } catch {
      // l'écriture de l'aperçu est facultative
    }
  }
  return { ok: true, provider: "console" };
}

export async function sendEmail(msg: EmailMessage): Promise<EmailResult> {
  const p = provider();
  try {
    const result = p === "resend" ? await sendWithResend(msg) : p === "smtp" ? await sendWithSmtp(msg) : await sendWithConsole(msg);
    if (!result.ok) console.error(`[email:${p}] échec type=${msg.tag ?? "-"} to=${maskEmail(msg.to)} : ${result.error}`);
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : "erreur inconnue";
    console.error(`[email:${p}] exception type=${msg.tag ?? "-"} to=${maskEmail(msg.to)} : ${message}`);
    return { ok: false, provider: p, error: message };
  }
}
