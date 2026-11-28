import { NextResponse } from "next/server";
import { resolveLegacyCategoryPath } from "@/lib/services/legacy";

/** Ancienne URL de catégorie WordPress → 301 vers la catégorie correspondante. */
export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return NextResponse.redirect(new URL(await resolveLegacyCategoryPath(path), request.url), 301);
}
