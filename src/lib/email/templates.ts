import { PRICE_UNIT_LABELS, QUOTE_STATUS_LABELS, type PriceUnitKey, type QuoteStatusKey } from "@/config/business";
import { formatCents } from "@/lib/utils/money";

/** Échappement HTML systématique de toute donnée dynamique. */
export function esc(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const nl2br = (v: string) => esc(v).replace(/\r?\n/g, "<br>");

export type EmailBrand = { companyName: string; siteUrl: string; phone?: string | null; email?: string | null };

function layout(brand: EmailBrand, preheader: string, body: string): string {
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>${esc(brand.companyName)}</title></head>
<body style="margin:0;padding:0;background:#f2f2f7;font-family:Helvetica,Arial,sans-serif;color:#11131c;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f7;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;">
<tr><td style="background:#090B12;padding:28px 32px;">
<span style="font-size:22px;font-weight:800;letter-spacing:-0.5px;color:#ffffff;">ESIL<span style="color:#D7F36A;">.</span></span>
<span style="font-size:12px;color:#a3a6c2;letter-spacing:2px;text-transform:uppercase;margin-left:8px;">Locations</span>
</td></tr>
<tr><td style="padding:32px;font-size:15px;line-height:1.6;">${body}</td></tr>
<tr><td style="padding:20px 32px 28px;border-top:1px solid #ececf3;font-size:12px;line-height:1.6;color:#6b6e85;">
${esc(brand.companyName)}${brand.phone ? ` · ${esc(brand.phone)}` : ""}${brand.email ? ` · ${esc(brand.email)}` : ""}<br>
<a href="${esc(brand.siteUrl)}" style="color:#635BFF;">${esc(brand.siteUrl.replace(/^https?:\/\//, ""))}</a>
</td></tr>
</table></td></tr></table></body></html>`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td style="background:#635BFF;border-radius:999px;">
<a href="${esc(href)}" style="display:inline-block;padding:12px 24px;color:#ffffff;font-weight:700;text-decoration:none;font-size:14px;">${esc(label)}</a></td></tr></table>`;
}

export type EmailQuoteItem = { name: string; reference: string | null; quantity: number; unitCents: number | null; lineCents: number | null; priceUnit: PriceUnitKey | null };
export type EmailQuote = {
  reference: string;
  firstName: string;
  lastName: string;
  company: string | null;
  email: string;
  phone: string;
  eventType: string;
  startDay: string;
  endDay: string;
  deliveryAddress: string;
  postalCode: string;
  city: string;
  comments: string | null;
  additionalInfo: string | null;
  totalCents: number;
  hasUnpricedItems: boolean;
  items: EmailQuoteItem[];
};

function itemsTable(q: EmailQuote): string {
  const rows = q.items
    .map(
      (i) => `<tr>
<td style="padding:10px 0;border-bottom:1px solid #ececf3;">${esc(i.name)}${i.reference ? `<br><span style="color:#6b6e85;font-size:12px;">Réf. ${esc(i.reference)}</span>` : ""}</td>
<td style="padding:10px 8px;border-bottom:1px solid #ececf3;text-align:center;white-space:nowrap;">× ${i.quantity}</td>
<td style="padding:10px 0;border-bottom:1px solid #ececf3;text-align:right;white-space:nowrap;">${
        i.unitCents === null ? '<span style="color:#6b6e85;">Sur devis</span>' : `${formatCents(i.lineCents ?? 0)}`
      }</td></tr>`,
    )
    .join("");
  const total = q.totalCents > 0
    ? `<tr><td colspan="2" style="padding:14px 0 0;font-weight:700;">Estimation indicative${q.hasUnpricedItems ? " (hors articles sur devis)" : ""}</td>
<td style="padding:14px 0 0;text-align:right;font-weight:700;white-space:nowrap;">${formatCents(q.totalCents)}</td></tr>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:8px 0 16px;">${rows}${total}</table>`;
}

function itemsText(q: EmailQuote): string {
  return q.items
    .map((i) => `- ${i.name}${i.reference ? ` (réf. ${i.reference})` : ""} × ${i.quantity} : ${i.unitCents === null ? "sur devis" : formatCents(i.lineCents ?? 0)}`)
    .join("\n");
}

const DISCLAIMER =
  "Cette demande ne constitue pas une réservation : la disponibilité du matériel et le tarif définitif vous seront confirmés dans notre devis.";

export function quoteReceivedCustomerEmail(brand: EmailBrand, q: EmailQuote) {
  const subject = `Votre demande de devis ${q.reference} a bien été reçue`;
  const html = layout(
    brand,
    `Référence ${q.reference} — nous revenons vers vous rapidement.`,
    `<h1 style="font-size:24px;line-height:1.2;margin:0 0 16px;">Merci ${esc(q.firstName)}, votre demande est bien reçue.</h1>
<p style="margin:0 0 16px;">Référence : <strong style="font-family:monospace;font-size:16px;">${esc(q.reference)}</strong></p>
<p style="margin:0 0 16px;">Notre équipe étudie votre sélection pour votre événement du <strong>${esc(q.startDay)}</strong> au <strong>${esc(q.endDay)}</strong> (${esc(q.eventType)}) et vous adresse un devis personnalisé dans les meilleurs délais.</p>
${itemsTable(q)}
<p style="margin:0 0 16px;padding:14px 16px;background:#f6f5ff;border-radius:12px;font-size:13px;color:#3b3f5c;">${esc(DISCLAIMER)}</p>
<p style="margin:0;">Livraison : ${esc(q.deliveryAddress)}, ${esc(q.postalCode)} ${esc(q.city)}</p>
${button(brand.siteUrl, "Retour sur le site")}
<p style="margin:0;font-size:13px;color:#6b6e85;">Une question ? Répondez simplement à cet e-mail${brand.phone ? ` ou appelez-nous au ${esc(brand.phone)}` : ""}.</p>`,
  );
  const text = `Merci ${q.firstName}, votre demande de devis est bien reçue.
Référence : ${q.reference}
Événement : ${q.eventType}, du ${q.startDay} au ${q.endDay}

${itemsText(q)}
${q.totalCents > 0 ? `\nEstimation indicative${q.hasUnpricedItems ? " (hors articles sur devis)" : ""} : ${formatCents(q.totalCents)}\n` : ""}
${DISCLAIMER}

${brand.companyName} — ${brand.siteUrl}`;
  return { subject, html, text };
}

export function newQuoteAdminEmail(brand: EmailBrand, q: EmailQuote, adminUrl: string) {
  const subject = `Nouvelle demande de devis ${q.reference} — ${q.firstName} ${q.lastName}`;
  const row = (label: string, value: string | null) =>
    value ? `<tr><td style="padding:4px 12px 4px 0;color:#6b6e85;white-space:nowrap;vertical-align:top;">${esc(label)}</td><td style="padding:4px 0;">${nl2br(value)}</td></tr>` : "";
  const html = layout(
    brand,
    `${q.eventType} du ${q.startDay} au ${q.endDay} — ${q.items.length} produit(s)`,
    `<h1 style="font-size:22px;margin:0 0 16px;">Nouvelle demande <span style="font-family:monospace;">${esc(q.reference)}</span></h1>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;margin-bottom:16px;">
${row("Client", `${q.firstName} ${q.lastName}`)}${row("Entreprise", q.company)}${row("E-mail", q.email)}${row("Téléphone", q.phone)}
${row("Événement", q.eventType)}${row("Dates", `du ${q.startDay} au ${q.endDay}`)}${row("Livraison", `${q.deliveryAddress}\n${q.postalCode} ${q.city}`)}
${row("Commentaires", q.comments)}${row("Infos complémentaires", q.additionalInfo)}
</table>
${itemsTable(q)}
${button(adminUrl, "Ouvrir dans le back-office")}`,
  );
  const text = `Nouvelle demande ${q.reference}
Client : ${q.firstName} ${q.lastName}${q.company ? ` (${q.company})` : ""}
E-mail : ${q.email} — Tél. : ${q.phone}
Événement : ${q.eventType}, du ${q.startDay} au ${q.endDay}
Livraison : ${q.deliveryAddress}, ${q.postalCode} ${q.city}
${q.comments ? `Commentaires : ${q.comments}\n` : ""}${q.additionalInfo ? `Infos : ${q.additionalInfo}\n` : ""}
${itemsText(q)}

${adminUrl}`;
  return { subject, html, text };
}

export function quoteStatusEmail(brand: EmailBrand, params: { reference: string; firstName: string; status: QuoteStatusKey; comment: string | null }) {
  const label = QUOTE_STATUS_LABELS[params.status];
  const intro: Record<QuoteStatusKey, string> = {
    NEW: "Votre demande a bien été enregistrée.",
    IN_PROGRESS: "Notre équipe étudie actuellement votre demande.",
    QUOTE_SENT: "Votre devis vous a été transmis. N'hésitez pas à revenir vers nous pour toute question.",
    ACCEPTED: "Merci pour votre confiance : votre devis est accepté. Nous revenons vers vous pour organiser la livraison.",
    REJECTED: "Nous ne sommes malheureusement pas en mesure de donner suite à votre demande.",
    CLOSED: "Votre demande est désormais clôturée.",
  };
  const subject = `Demande ${params.reference} : ${label.toLowerCase()}`;
  const html = layout(
    brand,
    `${label} — ${params.reference}`,
    `<h1 style="font-size:22px;margin:0 0 16px;">Bonjour ${esc(params.firstName)},</h1>
<p style="margin:0 0 12px;">Le statut de votre demande <strong style="font-family:monospace;">${esc(params.reference)}</strong> a évolué :</p>
<p style="display:inline-block;margin:0 0 16px;padding:6px 14px;border-radius:999px;background:#090B12;color:#D7F36A;font-weight:700;font-size:13px;">${esc(label)}</p>
<p style="margin:0 0 16px;">${esc(intro[params.status])}</p>
${params.comment ? `<p style="margin:0 0 16px;padding:14px 16px;background:#f6f5ff;border-radius:12px;">${nl2br(params.comment)}</p>` : ""}
<p style="margin:0;font-size:13px;color:#6b6e85;">Pour toute question, répondez simplement à cet e-mail.</p>`,
  );
  const text = `Bonjour ${params.firstName},\nVotre demande ${params.reference} : ${label}.\n${intro[params.status]}\n${params.comment ? `\n${params.comment}\n` : ""}\n${brand.companyName}`;
  return { subject, html, text };
}

export function contactAdminEmail(brand: EmailBrand, m: { name: string; email: string; phone: string | null; subject: string; message: string }, adminUrl: string) {
  const subject = `Nouveau message : ${m.subject} — ${m.name}`;
  const html = layout(
    brand,
    m.message.slice(0, 90),
    `<h1 style="font-size:22px;margin:0 0 16px;">Nouveau message de contact</h1>
<p style="margin:0 0 4px;"><strong>${esc(m.name)}</strong> — ${esc(m.email)}${m.phone ? ` — ${esc(m.phone)}` : ""}</p>
<p style="margin:0 0 16px;color:#6b6e85;">${esc(m.subject)}</p>
<p style="margin:0 0 16px;padding:14px 16px;background:#f6f5ff;border-radius:12px;">${nl2br(m.message)}</p>
${button(adminUrl, "Voir dans le back-office")}`,
  );
  const text = `Nouveau message de ${m.name} <${m.email}>${m.phone ? ` (${m.phone})` : ""}\nSujet : ${m.subject}\n\n${m.message}\n\n${adminUrl}`;
  return { subject, html, text };
}

export function customerLoginEmail(brand: EmailBrand, loginUrl: string) {
  const body = `<h1 style="margin:0 0 16px;font-size:22px;">Votre lien de connexion</h1>
<p>Cliquez sur le bouton ci-dessous pour accéder à votre espace client et suivre vos demandes de devis. Ce lien est valable 15 minutes et ne fonctionne qu'une fois.</p>
${button(loginUrl, "Accéder à mon espace")}
<p style="font-size:13px;color:#6b6e85;">Vous n'êtes pas à l'origine de cette demande ? Ignorez simplement ce message.</p>`;
  return {
    subject: `Votre lien de connexion — ${brand.companyName}`,
    html: layout(brand, "Votre lien de connexion à l'espace client", body),
    text: `Votre lien de connexion à l'espace client (valable 15 minutes, utilisable une fois) :\n${loginUrl}\n\nVous n'êtes pas à l'origine de cette demande ? Ignorez ce message.`,
  };
}

export function priceUnitLabel(unit: PriceUnitKey | null): string {
  return unit ? PRICE_UNIT_LABELS[unit] : "";
}
