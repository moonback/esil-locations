import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { JsonLd } from "@/components/seo/json-ld";
import { localBusinessJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";
import { getSiteSettings } from "@/lib/services/settings";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSiteSettings();
  return (
    <>
      <a href="#contenu" className="sr-only z-[100] rounded-full bg-lime px-4 py-2 font-bold text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Aller au contenu
      </a>
      <Header />
      <main id="contenu" className="-mt-[4.5rem]">
        {children}
      </main>
      <Footer />
      <JsonLd data={[localBusinessJsonLd(settings), websiteJsonLd(settings.companyName)]} />
    </>
  );
}
