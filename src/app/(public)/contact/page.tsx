import { type Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { PageIntro } from "@/components/catalog/catalog-view";
import { ContactForm } from "@/components/contact/contact-form";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { createFormToken } from "@/lib/security/form-token";
import { buildMetadata } from "@/lib/seo/metadata";
import { getSiteSettings, telHref } from "@/lib/services/settings";

export const metadata: Metadata = buildMetadata({
  title: "Contact",
  description: "Contactez ESIL Locations pour toute question sur la location de matériel événementiel.",
  path: "/contact",
});

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const s = await getSiteSettings();
  const address = [s.addressLine, [s.postalCode, s.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return (
    <>
      <PageIntro eyebrow="Parlons de votre projet" title="Contact" description="Une question sur un équipement, une disponibilité ou un projet particulier ? Écrivez-nous ou appelez-nous.">
        <Breadcrumbs items={[{ name: "Contact", href: "/contact" }]} />
      </PageIntro>
      <div className="container-x grid gap-10 pb-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ContactForm formToken={createFormToken()} />
        </div>
        <aside className="space-y-4 lg:col-span-5">
          {s.phone ? (
            <a href={telHref(s.phone)} className="group flex items-center gap-5 rounded-3xl border border-white/8 bg-ink-2 p-6 transition-colors hover:border-lime">
              <span className="grid size-14 place-items-center rounded-2xl bg-lime text-ink"><Phone className="size-6" aria-hidden="true" /></span>
              <span>
                <span className="block text-sm text-muted">Téléphone</span>
                <span className="font-display text-2xl font-bold group-hover:text-lime">{s.phone}</span>
              </span>
            </a>
          ) : null}
          {s.email ? (
            <a href={`mailto:${s.email}`} className="group flex items-center gap-5 rounded-3xl border border-white/8 bg-ink-2 p-6 transition-colors hover:border-lime">
              <span className="grid size-14 place-items-center rounded-2xl bg-violet text-white"><Mail className="size-6" aria-hidden="true" /></span>
              <span>
                <span className="block text-sm text-muted">E-mail</span>
                <span className="font-semibold break-all group-hover:text-lime">{s.email}</span>
              </span>
            </a>
          ) : null}
          {address ? (
            <div className="flex gap-5 rounded-3xl border border-white/8 bg-ink-2 p-6">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/8"><MapPin className="size-6" aria-hidden="true" /></span>
              <div>
                <span className="block text-sm text-muted">Adresse</span>
                <p className="font-semibold">{address}</p>
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-lime underline underline-offset-4">
                  Voir sur la carte
                </a>
              </div>
            </div>
          ) : null}
          {s.openingHours ? (
            <div className="flex gap-5 rounded-3xl border border-white/8 bg-ink-2 p-6">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/8"><Clock className="size-6" aria-hidden="true" /></span>
              <div>
                <span className="block text-sm text-muted">Horaires</span>
                <p className="font-semibold whitespace-pre-line">{s.openingHours}</p>
              </div>
            </div>
          ) : null}
          {s.serviceArea ? <p className="px-2 text-sm leading-relaxed text-muted"><strong className="text-paper">Zone d&apos;intervention : </strong>{s.serviceArea}</p> : null}
        </aside>
      </div>
    </>
  );
}
