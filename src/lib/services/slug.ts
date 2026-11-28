import { slugify } from "@/lib/utils/text";

/** Trouve un slug libre : "enceinte", "enceinte-2", "enceinte-3"… */
export async function uniqueSlug(base: string, isTaken: (slug: string) => Promise<boolean>): Promise<string> {
  const root = slugify(base) || "element";
  if (!(await isTaken(root))) return root;
  for (let i = 2; i < 500; i += 1) {
    const candidate = `${root.slice(0, 74)}-${i}`;
    if (!(await isTaken(candidate))) return candidate;
  }
  return `${root.slice(0, 60)}-${Date.now().toString(36)}`;
}
