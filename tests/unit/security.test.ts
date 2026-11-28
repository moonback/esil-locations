import { describe, expect, it } from "vitest";
import { escapeForTest } from "./helpers";
import { esc, quoteReceivedCustomerEmail } from "@/lib/email/templates";
import { createFormToken, verifyFormToken } from "@/lib/security/form-token";
import { sanitizeRichText, stripTags } from "@/lib/security/sanitize";
import { isAllowedRemoteUrl, resolveStorageKey } from "@/lib/services/media";

describe("assainissement HTML (XSS)", () => {
  it("supprime scripts, gestionnaires d'événements et URL javascript", () => {
    const html = sanitizeRichText(`<p onclick="x()">Bonjour<script>alert(1)</script></p><img src=x onerror=alert(1)><a href="javascript:alert(1)">lien</a><iframe src="https://evil.com/x"></iframe>`);
    expect(html).not.toMatch(/script|onerror|onclick|javascript:|evil\.com|<img/i);
    expect(html).toContain("Bonjour");
  });
  it("conserve la mise en forme autorisée et sécurise les liens externes", () => {
    const html = sanitizeRichText(`<h1>Titre</h1><p style="color:red"><strong>Gras</strong> <a href="https://example.com">ext</a> <a href="/catalogue">int</a></p>`);
    expect(html).toContain("<h2>Titre</h2>");
    expect(html).not.toContain("style=");
    expect(html).toContain('rel="noopener noreferrer nofollow"');
    expect(html).toContain('<a href="/catalogue">int</a>');
  });
  it("autorise les vidéos YouTube uniquement", () => {
    expect(sanitizeRichText('<iframe src="https://www.youtube.com/embed/abc"></iframe>')).toContain("youtube.com/embed/abc");
  });
  it("produit du texte brut décodé", () => {
    expect(stripTags("<b>Tv &amp; Mur</b> <script>x</script>")).toBe("Tv & Mur");
  });
  it("échappe les données dans les e-mails", () => {
    expect(esc(`<img src=x onerror="a">`)).toBe("&lt;img src=x onerror=&quot;a&quot;&gt;");
    const mail = quoteReceivedCustomerEmail(
      { companyName: "ESIL", siteUrl: "https://esil.test" },
      { reference: "ESIL-2611-ABCDEF", firstName: "<b>Jo</b>", lastName: "X", company: null, email: "a@b.c", phone: "0", eventType: "Mariage", startDay: "01/01/2027", endDay: "02/01/2027", deliveryAddress: "1 rue", postalCode: "78520", city: "Limay", comments: null, additionalInfo: null, totalCents: 1000, hasUnpricedItems: false, items: [{ name: "<script>", reference: null, quantity: 1, unitCents: 1000, lineCents: 1000, priceUnit: "FLAT" }] },
    );
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain(escapeForTest("<b>Jo</b>"));
    expect(mail.html).toContain("ne constitue pas une réservation");
  });
});

describe("jeton anti-robot", () => {
  it("refuse un envoi trop rapide, accepte ensuite, puis expire", () => {
    const t0 = 1_800_000_000_000;
    const token = createFormToken(t0);
    expect(verifyFormToken(token, t0 + 500)).toEqual({ ok: false, reason: "too_fast" });
    expect(verifyFormToken(token, t0 + 5_000)).toEqual({ ok: true });
    expect(verifyFormToken(token, t0 + 1000 * 60 * 60 * 7)).toEqual({ ok: false, reason: "expired" });
  });
  it("refuse un jeton falsifié", () => {
    const token = createFormToken(1);
    expect(verifyFormToken(token.replace(/.$/, (c) => (c === "A" ? "B" : "A")), 10_000).ok).toBe(false);
    expect(verifyFormToken("abc.def").ok).toBe(false);
    expect(verifyFormToken(undefined).ok).toBe(false);
  });
});

describe("médias", () => {
  it("bloque la traversée de répertoires", () => {
    expect(() => resolveStorageKey("../../etc/passwd")).toThrow();
    expect(() => resolveStorageKey("/etc/passwd")).toThrow();
    expect(() => resolveStorageKey("products/2026/11/a b.webp")).toThrow();
    expect(resolveStorageKey("products/2026/11/abc.webp")).toMatch(/products\/2026\/11\/abc\.webp$/);
  });
  it("n'autorise le téléchargement distant qu'en https vers les hôtes déclarés (anti-SSRF)", () => {
    const hosts = ["esil-locations.com"];
    expect(isAllowedRemoteUrl("https://esil-locations.com/wp-content/uploads/a.jpg", hosts)).toBe(true);
    expect(isAllowedRemoteUrl("http://esil-locations.com/a.jpg", hosts)).toBe(false);
    expect(isAllowedRemoteUrl("https://169.254.169.254/latest/meta-data", hosts)).toBe(false);
    expect(isAllowedRemoteUrl("https://esil-locations.com.evil.com/a.jpg", hosts)).toBe(false);
    expect(isAllowedRemoteUrl("https://user:pass@esil-locations.com/a.jpg", hosts)).toBe(false);
    expect(isAllowedRemoteUrl("https://esil-locations.com:8443/a.jpg", hosts)).toBe(false);
  });
});
