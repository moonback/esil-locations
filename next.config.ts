import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Politique de sécurité du contenu. 'unsafe-inline' reste requis pour les
 * scripts d'amorçage de Next.js sans nonce (pages statiques mises en cache).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://www.google.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Le slash final des anciennes URLs WordPress est traité par le proxy (une seule redirection 301).
  skipTrailingSlashRedirect: true,
  reactStrictMode: true,
  typedRoutes: false,
  images: {
    formats: ["image/avif", "image/webp"],
    localPatterns: [{ pathname: "/media/**" }, { pathname: "/images/**" }, { pathname: "/logos/**" }],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  experimental: {
    serverActions: { bodySizeLimit: "30mb" },
    proxyClientMaxBodySize: "30mb",
  },
  serverExternalPackages: ["sharp", "@prisma/adapter-pg", "pg"],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
    ];
  },
  async redirects() {
    // Motifs génériques WordPress/WooCommerce (301). Les correspondances précises
    // (produits, catégories, pages) sont gérées en base : /admin/redirections.
    return [
      { source: "/boutique", destination: "/catalogue", statusCode: 301 },
      { source: "/boutique/page/:n(\\d+)", destination: "/catalogue?page=:n", statusCode: 301 },
      { source: "/shop/page/:n(\\d+)", destination: "/catalogue?page=:n", statusCode: 301 },
      { source: "/product/:slug", destination: "/produit/:slug", statusCode: 301 },
      { source: "/wp-admin/:path*", destination: "/admin", statusCode: 301 },
      { source: "/wp-login.php", destination: "/admin/connexion", statusCode: 301 },
      { source: "/feed", destination: "/", statusCode: 301 },
    ];
  },
};

export default nextConfig;
