import { type Metadata } from "next";
import { LogIn } from "lucide-react";
import { PageIntro } from "@/components/catalog/catalog-view";
import { signInWithTokenAction } from "@/lib/actions/customer";
import { buildMetadata } from "@/lib/seo/metadata";

// Le jeton est dans l'URL : il ne doit pas fuiter via l'en-tête Referer.
export const metadata: Metadata = { ...buildMetadata({ title: "Connexion à mon espace", path: "/espace-client/connexion", noindex: true }), referrer: "no-referrer" };

type Props = { searchParams: Promise<{ t?: string | string[] }> };

/** Le GET n'utilise pas le jeton : seul le clic (POST) le consomme. */
export default async function CustomerSignInPage({ searchParams }: Props) {
  const t = (await searchParams).t;
  const token = typeof t === "string" ? t.slice(0, 100) : "";
  return (
    <>
      <PageIntro eyebrow="Espace client" title="Connexion" description="Confirmez la connexion à votre espace client." />
      <div className="container-x pb-12">
        <form action={signInWithTokenAction} className="max-w-xl rounded-3xl border border-white/8 bg-ink-2 p-6 sm:p-8">
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-lime font-bold text-ink transition-colors hover:bg-lime-600">
            <LogIn className="size-5" aria-hidden="true" /> Accéder à mon espace
          </button>
        </form>
      </div>
    </>
  );
}
