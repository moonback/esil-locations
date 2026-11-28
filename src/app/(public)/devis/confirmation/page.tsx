import { type Metadata } from "next";
import { CheckCircle2, Mail, Phone } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { getSiteSettings, telHref } from "@/lib/services/settings";

export const metadata: Metadata = { title: "Demande envoyée", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ ref?: string | string[] }> };

export default async function QuoteConfirmationPage({ searchParams }: Props) {
  const raw = (await searchParams).ref;
  const ref = typeof raw === "string" && /^ESIL-\d{4}-[A-Z0-9]{6}$/.test(raw) ? raw : null;
  const settings = await getSiteSettings();
  return (
    <section className="relative isolate overflow-hidden pt-[4.5rem]">
      <div aria-hidden="true" className="absolute top-20 left-1/2 -z-10 h-96 w-[50rem] -translate-x-1/2 rounded-full bg-lime/15 blur-[120px]" />
      <div className="container-x flex min-h-[70dvh] flex-col items-center justify-center py-20 text-center">
        <span className="grid size-20 animate-rise place-items-center rounded-full bg-lime text-ink">
          <CheckCircle2 className="size-10" aria-hidden="true" />
        </span>
        <h1 className="mt-8 max-w-3xl animate-rise text-5xl leading-[0.95] font-extrabold [animation-delay:80ms] sm:text-6xl">Votre demande est envoyée&nbsp;!</h1>
        {ref ? (
          <p className="mt-6 animate-rise text-lg [animation-delay:160ms]">
            Référence de votre demande :{" "}
            <strong data-testid="quote-reference" className="rounded-lg bg-white/8 px-3 py-1 font-mono text-lime">{ref}</strong>
          </p>
        ) : null}
        <p className="mt-6 max-w-2xl animate-rise text-lg leading-relaxed text-paper/75 [animation-delay:200ms]">
          <Mail className="mr-2 inline size-5 text-lime" aria-hidden="true" />
          Un e-mail de confirmation vient de vous être adressé. Notre équipe vérifie la disponibilité du matériel et vous envoie votre devis personnalisé.
        </p>
        <p className="mt-4 max-w-2xl text-sm text-muted">Rappel : cette demande ne constitue pas une réservation ferme tant que vous n&apos;avez pas accepté notre devis.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/catalogue" variant="lime" size="lg">Retour au catalogue</ButtonLink>
          {settings.phone ? (
            <a href={telHref(settings.phone)} className="inline-flex h-14 items-center gap-2 rounded-full border border-white/15 px-7 font-semibold hover:border-white/40">
              <Phone className="size-4" aria-hidden="true" /> {settings.phone}
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}
