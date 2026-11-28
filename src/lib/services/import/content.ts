import { sanitizeRichText } from "@/lib/security/sanitize";
import { htmlToPlainText, normalizeSearch } from "@/lib/utils/text";

export const DEFAULT_LEGACY_HOSTS = ["esil-locations.com", "www.esil-locations.com", "esil-location.com", "www.esil-location.com"];

/** Supprime les shortcodes WordPress ; [embed]URL[/embed] devient un lien. */
export function stripShortcodes(html: string): string {
  return html
    .replace(/\[embed[^\]]*\](https?:\/\/[^\s[]+)\[\/embed\]/gi, '<a href="$1">$1</a>')
    .replace(/\[(video|audio|gallery|caption|playlist)[^\]]*\][\s\S]*?\[\/\1\]/gi, "")
    .replace(/\[\/?[a-z_][a-z0-9_-]*(?:\s[^\]]*)?\]/gi, "");
}

const BLOCK_START = /^\s*<(p|ul|ol|li|h[1-6]|table|thead|tbody|tr|td|th|div|section|blockquote|iframe|hr|dl|dd|dt)[\s>/]/i;

/** Équivalent simplifié de wpautop : paragraphes sur lignes vides, <br> sur retours simples. */
export function autoParagraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      if (BLOCK_START.test(chunk)) return chunk;
      return `<p>${chunk.replace(/\n/g, "<br>")}</p>`;
    })
    .join("\n");
}

/** Liens absolus vers l'ancien site → chemins relatifs (pris en charge par les redirections 301). */
export function rewriteLegacyLinks(html: string, hosts: string[] = DEFAULT_LEGACY_HOSTS): string {
  return html.replace(/href=(["'])(https?:\/\/([^/"']+)(\/[^"']*)?)\1/gi, (match, quote: string, _url: string, host: string, path: string | undefined) => {
    if (!hosts.includes(host.toLowerCase())) return match;
    return `href=${quote}${path || "/"}${quote}`;
  });
}

/** Clé de comparaison d'une ligne de texte (sans balises, accents, ponctuation). */
export function lineKey(line: string): string {
  return normalizeSearch(htmlToPlainText(line));
}

/** Retire les lignes reconnues comme blocs répétés (coordonnées, horaires…). */
export function removeBoilerplate(text: string, boilerplate: Set<string>): string {
  if (!boilerplate.size) return text;
  return text
    .split("\n")
    .filter((line) => !boilerplate.has(lineKey(line)))
    .join("\n");
}

export type BoilerplateCandidate = { key: string; sample: string; count: number };

/**
 * Détecte les lignes répétées à l'identique dans de nombreuses descriptions
 * (ex. adresse, horaires, téléphone recopiés dans chaque fiche).
 */
export function detectBoilerplate(texts: string[], minShare = 0.03, minCount = 8): BoilerplateCandidate[] {
  const counts = new Map<string, { sample: string; count: number }>();
  for (const text of texts) {
    const seen = new Set<string>();
    for (const line of text.split("\n")) {
      const key = lineKey(line);
      if (key.length < 12 || seen.has(key)) continue;
      seen.add(key);
      const entry = counts.get(key);
      if (entry) entry.count += 1;
      else counts.set(key, { sample: htmlToPlainText(line).slice(0, 200), count: 1 });
    }
  }
  const threshold = Math.max(minCount, Math.ceil(texts.length * minShare));
  return [...counts.entries()]
    .filter(([, v]) => v.count >= threshold)
    .map(([key, v]) => ({ key, sample: v.sample, count: v.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 30);
}

/** Chaîne complète : texte WooCommerce → HTML assaini prêt à enregistrer. */
export function convertWooContent(text: string, options: { boilerplate?: Set<string>; legacyHosts?: string[] } = {}): string {
  if (!text.trim()) return "";
  let html = stripShortcodes(text);
  html = removeBoilerplate(html, options.boilerplate ?? new Set());
  html = autoParagraphs(html);
  html = rewriteLegacyLinks(html, options.legacyHosts);
  return sanitizeRichText(html);
}

/** Mention « tarif HT » présente dans la fiche d'origine → précision affichée près du tarif. */
export function detectPriceNote(...texts: string[]): string | null {
  const plain = texts.map((t) => htmlToPlainText(t)).join(" ");
  return /tarifs?\s+(est|sont|s'entend(ent)?|indiqu[ée]s?)\s+(en\s+)?ht\b/i.test(plain) ? "Tarif HT" : null;
}
