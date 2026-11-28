import { NextResponse, type NextRequest } from "next/server";
import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth/auth.config";
import { resolveTrailingSlashTarget } from "@/lib/services/legacy";
import { findRedirect, normalizePath, recordRedirectHit } from "@/lib/services/redirects";

const { auth } = NextAuth(authConfig);

const SKIP_REDIRECT_PREFIXES = ["/admin", "/api", "/media", "/_next"];

/**
 * 1. Protection de /admin (première barrière ; chaque page et action revérifie côté serveur).
 * 2. Redirections 301 administrables (anciennes URLs WordPress), table mise en cache 60 s.
 */
export default auth(async (request) => {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    if (pathname.length > 6 && pathname.endsWith("/")) {
      return NextResponse.redirect(new URL(pathname.replace(/\/+$/, "") + search, request.nextUrl), 308);
    }
    const isLogin = pathname === "/admin/connexion";
    if (!request.auth?.user && !isLogin) {
      const url = new URL("/admin/connexion", request.nextUrl);
      if (pathname !== "/admin") url.searchParams.set("retour", pathname);
      return NextResponse.redirect(url);
    }
    if (request.auth?.user && isLogin) return NextResponse.redirect(new URL("/admin", request.nextUrl));
    return NextResponse.next();
  }

  if ((request.method === "GET" || request.method === "HEAD") && !SKIP_REDIRECT_PREFIXES.some((p) => pathname.startsWith(p))) {
    try {
      const match = await findRedirect(pathname);
      if (match) {
        void recordRedirectHit(normalizePath(pathname));
        const target = new URL(match.toPath, request.nextUrl);
        if (!match.toPath.includes("?") && search) target.search = search;
        return NextResponse.redirect(target, match.statusCode === 302 ? 302 : 301);
      }
      // Anciennes URLs WordPress à slash final : une seule redirection 301 vers la page finale.
      if (pathname.length > 1 && pathname.endsWith("/")) {
        const clean = pathname.replace(/\/+$/, "") || "/";
        const target = new URL(await resolveTrailingSlashTarget(clean), request.nextUrl);
        target.search = search;
        return NextResponse.redirect(target, 301);
      }
    } catch (error) {
      console.error("[proxy] redirections indisponibles", error instanceof Error ? error.message : error);
    }
  }
  return NextResponse.next();
}) as (request: NextRequest) => Promise<Response>;

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|images/|logos/|.*\\.(?:png|jpg|jpeg|webp|avif|svg|ico|css|js|woff2?)$).*)"],
};
