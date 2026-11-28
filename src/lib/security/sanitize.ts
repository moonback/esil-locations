import sanitizeHtml from "sanitize-html";

/**
 * Assainissement HTML (liste blanche stricte). Appliqué à l'écriture ET au rendu
 * de tout contenu riche (descriptions produits, pages éditoriales).
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li",
    "h2", "h3", "h4", "blockquote", "table", "thead", "tbody", "tr", "th", "td", "hr", "iframe",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    iframe: ["src", "title", "allowfullscreen", "width", "height"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesAppliedToAttributes: ["href", "src"],
  allowProtocolRelative: false,
  allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com"],
  // Les titres h1 sont réservés au nom de la page : on les rétrograde.
  transformTags: {
    h1: "h2",
    b: "strong",
    i: "em",
    a: (tagName, attribs) => {
      const href = attribs.href ?? "";
      const external = /^https?:\/\//i.test(href);
      const out: Record<string, string> = { href };
      if (attribs.title) out.title = attribs.title;
      if (external) {
        out.target = "_blank";
        out.rel = "noopener noreferrer nofollow";
      }
      return { tagName, attribs: out };
    },
  },
  exclusiveFilter: (frame) => frame.tag === "p" && !frame.text.trim() && !frame.mediaChildren.length,
};

export function sanitizeRichText(html: string | null | undefined): string {
  if (!html) return "";
  return sanitizeHtml(html, OPTIONS).replace(/(<p>\s*<\/p>)+/g, "").trim();
}

/**
 * Retire tout balisage (champs texte simple) et renvoie du texte brut décodé.
 * Le résultat n'est jamais injecté comme HTML : React et les gabarits e-mail l'échappent.
 */
export function stripTags(value: string): string {
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} })
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim();
}
