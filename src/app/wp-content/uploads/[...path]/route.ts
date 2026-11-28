import { NextResponse } from "next/server";
import { resolveLegacyUpload } from "@/lib/services/legacy";

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const target = await resolveLegacyUpload(`/wp-content/uploads/${path.join("/")}`);
  if (!target) return new Response("Not found", { status: 404 });
  return NextResponse.redirect(new URL(target, request.url), 301);
}
