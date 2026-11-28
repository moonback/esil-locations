import Link from "next/link";
import { ArrowUpRight, CalendarCheck, ClipboardList, Headphones, MessageCircle, PartyPopper, ShieldCheck, Truck, Wrench } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { ProductVisual } from "@/components/catalog/product-visual";
import { cn } from "@/lib/utils/cn";

export type HomeCategory = { name: string; slug: string; description: string | null; count: number };

/** Répartition sans trou sur 6 colonnes : 4+2 (haute), 2+2, puis le reste partagé à parts égales. */
export function bentoLayout(count: number): { span: string; tall: boolean; big: boolean }[] {
  const spanClass: Record<number, string> = { 2: "md:col-span-2", 3: "md:col-span-3", 4: "md:col-span-4", 6: "md:col-span-6" };
  if (count <= 0) return [];
  if (count === 1) return [{ span: spanClass[6] as string, tall: false, big: true }];
  if (count === 2) return [{ span: spanClass[3] as string, tall: false, big: true }, { span: spanClass[3] as string, tall: false, big: true }];
  if (count === 3) return [{ span: spanClass[4] as string, tall: false, big: true }, { span: spanClass[2] as string, tall: true, big: false }, { span: spanClass[4] as string, tall: false, big: false }];
  const head = [
    { span: spanClass[4] as string, tall: false, big: true },
    { span: spanClass[2] as string, tall: true, big: false },
    { span: spanClass[2] as string, tall: false, big: false },
    { span: spanClass[2] as string, tall: false, big: false },
  ];
  const rest: { span: string; tall: boolean; big: boolean }[] = [];
  let remaining = count - 4;
  while (remaining > 0) {
    const inRow = remaining >= 3 ? 3 : remaining;
    for (let i = 0; i < inRow; i += 1) rest.push({ span: spanClass[6 / inRow] as string, tall: false, big: inRow === 1 });
    remaining -= inRow;
  }
  return [...head, ...rest];
}

export function CategoryBento({ categories }: { categories: HomeCategory[] }) {
  if (!categories.length) return null;
  const layout = bentoLayout(categories.length);
  return (
    <section className="container-x py-24" aria-labelledby="cat-title">
      <SectionHeading
        eyebrow="L'univers ESIL"
        title={<span id="cat-title">Tout pour faire vibrer votre événement</span>}
        description="Son, lumière, jeux et décoration : explorez nos univers et composez votre sélection."
        action={<ButtonLink href="/catalogue" variant="outline">Voir tout le catalogue</ButtonLink>}
      />
      <ul className="mt-14 grid auto-rows-[minmax(15rem,auto)] gap-4 md:grid-cols-6">
        {categories.map((c, i) => {
          const cell = layout[i] ?? { span: "md:col-span-2", tall: false, big: false };
          const big = cell.big;
          return (
            <li key={c.slug} className={cn(cell.span, cell.tall && "md:row-span-2")}>
              <Link
                href={`/catalogue/${c.slug}`}
                className="group relative flex h-full min-h-60 flex-col justify-between overflow-hidden rounded-3xl border border-white/8 p-7 transition-all duration-500 hover:border-violet/50 hover:shadow-glow"
              >
                <ProductVisual image={null} name={c.name} hint={c.name} className="absolute inset-0 -z-10" imgClassName="size-28 opacity-25 transition-transform duration-700 group-hover:scale-125 group-hover:-rotate-6" />
                <div className="flex items-start justify-between gap-4">
                  <span className="rounded-full bg-ink/70 px-3 py-1 text-xs font-bold backdrop-blur">{c.count} équipement{c.count > 1 ? "s" : ""}</span>
                  <span className="grid size-11 place-items-center rounded-full bg-white/10 backdrop-blur transition-all duration-500 group-hover:rotate-45 group-hover:bg-lime group-hover:text-ink">
                    <ArrowUpRight className="size-5" aria-hidden="true" />
                  </span>
                </div>
                <div>
                  <h3 className={cn("font-extrabold", big ? "text-4xl sm:text-5xl" : "text-3xl")}>{c.name}</h3>
                  {c.description ? <p className="mt-3 max-w-md text-paper/70">{c.description}</p> : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const SERVICES = [
  { Icon: Truck, title: "Livraison et reprise", text: "Nous livrons et récupérons le matériel sur le lieu de votre événement, selon les modalités précisées dans votre devis." },
  { Icon: Wrench, title: "Installation et mise en service", text: "Installation, mise en situation et explication du fonctionnement sont proposées pour une prise en main sereine." },
  { Icon: Headphones, title: "Conseil technique", text: "Une question sur la puissance, le nombre de projecteurs ou le choix d'un pack ? Nous vous orientons vers le bon équipement." },
];

export function Services() {
  return (
    <section className="relative overflow-hidden bg-paper py-24 text-ink" aria-labelledby="services-title">
      <div className="container-x">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="mb-4 inline-flex items-center gap-2 text-xs font-bold tracking-[0.22em] text-violet uppercase">
              <span className="h-px w-6 bg-violet" aria-hidden="true" />
              Nos prestations
            </p>
            <h2 id="services-title" className="text-4xl leading-[1.02] font-extrabold sm:text-5xl lg:text-6xl">
              Plus qu&apos;une location : un accompagnement.
            </h2>
          </div>
          <p className="text-lg leading-relaxed text-ink/70 lg:col-span-5">
            Chaque demande est étudiée par notre équipe pour vous proposer un devis adapté à votre lieu, à vos dates et à votre public.
          </p>
        </div>
        <ul className="mt-14 grid gap-5 md:grid-cols-3">
          {SERVICES.map(({ Icon, title, text }) => (
            <li key={title} className="group rounded-3xl border border-ink/10 bg-white p-8 transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgb(9_11_18/0.35)]">
              <span className="grid size-14 place-items-center rounded-2xl bg-ink text-lime transition-transform duration-500 group-hover:-rotate-6">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-8 text-2xl font-bold">{title}</h3>
              <p className="mt-3 leading-relaxed text-ink/70">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Advantages({ serviceArea, productCount }: { serviceArea: string | null; productCount: number }) {
  const items = [
    { Icon: PartyPopper, title: "Un catalogue complet", text: productCount > 0 ? `${productCount} équipements pour le son, la lumière, le jeu et la décoration.` : "Son, lumière, jeu et décoration réunis au même endroit." },
    { Icon: ClipboardList, title: "Un seul devis", text: "Composez librement votre sélection : nous vous répondons avec une proposition globale." },
    { Icon: ShieldCheck, title: "Sans engagement", text: "Votre demande de devis n'engage à rien : elle ne vaut pas réservation tant que vous n'avez pas validé notre proposition." },
    { Icon: Truck, title: "Zone d'intervention", text: serviceArea ?? "Contactez-nous pour connaître nos conditions de livraison." },
  ];
  return (
    <section className="container-x py-24" aria-labelledby="adv-title">
      <SectionHeading eyebrow="Pourquoi ESIL" title={<span id="adv-title">Les bonnes raisons de nous confier votre événement</span>} />
      <ul className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-white/8 bg-white/8 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ Icon, title, text }) => (
          <li key={title} className="bg-ink p-8 transition-colors duration-500 hover:bg-ink-2">
            <Icon className="size-7 text-lime" aria-hidden="true" />
            <h3 className="mt-6 font-sans text-xl font-bold tracking-normal">{title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-muted">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STEPS = [
  { Icon: ClipboardList, title: "Composez votre sélection", text: "Parcourez le catalogue et ajoutez les équipements souhaités avec leurs quantités." },
  { Icon: CalendarCheck, title: "Précisez votre événement", text: "Dates, lieu de livraison, type d'événement : quelques informations suffisent." },
  { Icon: MessageCircle, title: "Recevez votre devis", text: "Nous vérifions la disponibilité et vous adressons un devis personnalisé." },
  { Icon: PartyPopper, title: "Profitez de la fête", text: "Une fois le devis accepté, nous organisons la livraison et l'installation." },
];

export function Process() {
  return (
    <section className="relative overflow-hidden border-y border-white/8 bg-ink-2 py-24" aria-labelledby="process-title">
      <div aria-hidden="true" className="absolute -right-40 top-10 h-96 w-96 rounded-full bg-violet/25 blur-[120px]" />
      <div className="container-x relative">
        <SectionHeading eyebrow="Comment ça marche" title={<span id="process-title">Votre location en 4 étapes</span>} align="center" />
        <ol className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ Icon, title, text }, i) => (
            <li key={title} className="relative rounded-3xl border border-white/8 bg-ink p-7">
              <span className="text-outline font-display text-7xl leading-none font-extrabold">{String(i + 1).padStart(2, "0")}</span>
              <Icon className="absolute top-7 right-7 size-6 text-violet-300" aria-hidden="true" />
              <h3 className="mt-6 font-sans text-xl font-bold tracking-normal">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function CtaBand({ title, text, phone }: { title: string; text: string; phone: string | null }) {
  return (
    <section className="container-x pt-24" aria-labelledby="cta-title">
      <div className="grain relative isolate overflow-hidden rounded-[2.5rem] bg-violet px-8 py-16 sm:px-14 lg:py-24">
        <div aria-hidden="true" className="absolute -top-24 -right-24 -z-10 size-96 rounded-full bg-lime/40 blur-[100px]" />
        <div aria-hidden="true" className="absolute -bottom-32 left-10 -z-10 size-96 rounded-full bg-ink/40 blur-[100px]" />
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <h2 id="cta-title" className="text-4xl leading-[0.98] font-extrabold text-white sm:text-6xl lg:text-7xl">{title}</h2>
            <p className="mt-6 max-w-2xl text-lg text-white/85">{text}</p>
          </div>
          <div className="flex flex-col gap-3 lg:col-span-4">
            <ButtonLink href="/devis" variant="lime" size="lg">Demander mon devis</ButtonLink>
            {phone ? (
              <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="inline-flex h-14 items-center justify-center rounded-full border border-white/40 font-bold text-white transition-colors hover:bg-white/10">
                Appeler le {phone}
              </a>
            ) : (
              <ButtonLink href="/contact" variant="outline" size="lg" className="border-white/40">Nous contacter</ButtonLink>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
