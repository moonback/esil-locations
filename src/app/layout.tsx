import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import { siteUrl } from "@/config/site";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap", weight: ["500", "600", "700", "800"] });
const sans = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "ESIL Locations — Location de matériel événementiel", template: "%s | ESIL Locations" },
  description: "Location de sonorisation, éclairage, bornes d'arcade, jeux et décoration pour vos événements. Demande de devis gratuite.",
  applicationName: "ESIL Locations",
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#090B12",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={`${display.variable} ${sans.variable}`}>
      <body className="min-h-dvh bg-ink text-paper">{children}</body>
    </html>
  );
}
