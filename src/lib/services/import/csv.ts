import Papa from "papaparse";

export type ParsedCsv = { headers: string[]; rows: Record<string, string>[]; errors: { row: number; message: string }[]; delimiter: string };

/** En-tête normalisé : espaces insécables → espaces, apostrophes typographiques, espaces multiples. */
export function normalizeHeader(header: string): string {
  return header
    .replace(/^﻿/, "")
    .replace(/[  ]/g, " ")
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Détermine le séparateur d'après la première ligne (l'en-tête) uniquement :
 * la détection automatique de Papa Parse se trompe sur les exports WooCommerce
 * dont les descriptions contiennent du CSS inline (« ; »).
 */
export function detectDelimiter(text: string): string {
  let inQuotes = false;
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] as string;
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && (ch === "\n" || ch === "\r")) break;
    else if (!inQuotes && ch in counts) counts[ch] = (counts[ch] ?? 0) + 1;
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? best[0] : ",";
}

export function parseCsv(input: string): ParsedCsv {
  const text = input.replace(/^﻿/, "");
  const delimiter = detectDelimiter(text);
  // Les exports WooCommerce terminent les lignes par \n et peuvent contenir des \r isolés dans les champs.
  const newline = /\r\n/.test(text.slice(0, 5000).split("\n")[0] + "\n") ? "\r\n" : "\n";
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    delimiter,
    newline,
    skipEmptyLines: "greedy",
    transformHeader: normalizeHeader,
  });
  const errors = result.errors
    .filter((e) => e.code !== "TooFewFields" && e.code !== "TooManyFields")
    .map((e) => ({ row: (e.row ?? 0) + 2, message: e.message }));
  return { headers: result.meta.fields ?? [], rows: result.data, errors, delimiter };
}
