import Image from "next/image";
import { ArrowRight, Search } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

/** Faisceaux de lumière façon scène : purement décoratifs (CSS). */
export function StageBeams() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-[30%] left-[8%] h-[150%] w-[22rem] origin-top animate-beam bg-[conic-gradient(from_180deg_at_50%_0%,transparent_42%,rgb(99_91_255/0.55)_50%,transparent_58%)] blur-2xl" />
      <div className="absolute -top-[30%] left-[40%] h-[150%] w-[26rem] origin-top animate-beam bg-[conic-gradient(from_180deg_at_50%_0%,transparent_44%,rgb(215_243_106/0.28)_50%,transparent_56%)] blur-2xl [animation-delay:-3s]" />
      <div className="absolute -top-[30%] right-[4%] h-[150%] w-[22rem] origin-top animate-beam bg-[conic-gradient(from_180deg_at_50%_0%,transparent_42%,rgb(162_157_255/0.45)_50%,transparent_58%)] blur-2xl [animation-delay:-6s]" />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink via-ink/70 to-transparent" />
    </div>
  );
}

export function Hero({
  eyebrow,
  title,
  subtitle,
  stats,
  productCount,
  categoryNames,
  imageUrl,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  stats: { value: string; label: string }[];
  productCount: number;
  categoryNames: string[];
  imageUrl?: string | null;
}) {
  const words = title.split(" ");
  const last = words.pop();
  return (
    <section className="grain relative isolate overflow-hidden pt-[4.5rem]">
      {imageUrl ? (
        <div className="absolute inset-0 -z-20" aria-hidden="true">
          <Image
            src={imageUrl}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-55 motion-safe:animate-hero-zoom"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/75 to-ink/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/20" />
        </div>
      ) : null}
      <div className="grid-lines absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" aria-hidden="true" />
      <StageBeams />
      <div aria-hidden="true" className="pointer-events-none absolute top-[18%] right-[8%] hidden size-56 rounded-full bg-violet/20 blur-3xl motion-safe:animate-float sm:block" />
      <div aria-hidden="true" className="pointer-events-none absolute right-[28%] bottom-[24%] hidden size-36 rounded-full bg-lime/10 blur-3xl motion-safe:animate-float [animation-delay:-3s] lg:block" />
      <div className="container-x relative flex min-h-[min(92dvh,56rem)] flex-col justify-center py-20">
        <p className="mb-8 inline-flex w-fit animate-rise items-center gap-2.5 rounded-full border border-white/12 bg-white/5 px-4 py-2 text-sm font-semibold backdrop-blur">
          <span className="size-2 animate-pulse-dot rounded-full bg-lime" aria-hidden="true" />
          {eyebrow}
        </p>
        <h1 className="max-w-6xl animate-rise text-[clamp(3rem,9vw,8.5rem)] leading-[0.9] font-extrabold [animation-delay:80ms]">
          {words.join(" ")} <span className="text-gradient">{last}</span>
        </h1>
        <p className="mt-8 max-w-2xl animate-rise text-lg leading-relaxed text-paper/75 [animation-delay:160ms] sm:text-xl">{subtitle}</p>

        <form action="/catalogue" method="get" role="search" className="mt-10 flex max-w-2xl animate-rise flex-col gap-3 [animation-delay:240ms] sm:flex-row">
          <label htmlFor="hero-search" className="sr-only">
            Rechercher un équipement
          </label>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="hero-search"
              name="q"
              type="search"
              placeholder="Enceinte, lyre, borne d'arcade, machine à fumée…"
              className="h-14 w-full rounded-full border border-white/12 bg-ink-2/80 pr-5 pl-13 text-base backdrop-blur outline-none placeholder:text-muted-2 focus:border-violet focus:ring-4 focus:ring-violet/20"
            />
          </div>
          <button type="submit" className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-violet px-7 font-bold text-white transition-colors hover:bg-violet-600">
            Rechercher
          </button>
        </form>

        <div className="mt-6 flex animate-rise flex-wrap items-center gap-3 [animation-delay:320ms]">
          <ButtonLink href="/catalogue" variant="lime" size="lg">
            Explorer le catalogue <ArrowRight className="size-5 transition-transform group-hover/btn:translate-x-1" aria-hidden="true" />
          </ButtonLink>
          <ButtonLink href="/devis" variant="outline" size="lg">
            Demander un devis
          </ButtonLink>
        </div>

        <dl className="mt-16 grid max-w-3xl animate-rise grid-cols-2 gap-6 border-t border-white/10 pt-8 [animation-delay:400ms] sm:grid-cols-4">
          {productCount > 0 ? (
            <div>
              <dt className="text-sm text-muted">Références au catalogue</dt>
              <dd className="font-display text-4xl font-extrabold">{productCount}</dd>
            </div>
          ) : null}
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-sm text-muted">{s.label}</dt>
              <dd className="font-display text-4xl font-extrabold">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {categoryNames.length ? (
        <div className="relative border-y border-white/8 bg-ink-2/60 py-5" aria-hidden="true">
          <div className="flex w-max animate-marquee gap-10 whitespace-nowrap">
            {[...categoryNames, ...categoryNames, ...categoryNames, ...categoryNames].map((name, i) => (
              <span key={`${name}-${i}`} className="flex items-center gap-10 font-display text-3xl font-bold text-paper/80 sm:text-4xl">
                {name}
                <span className="size-3 rotate-45 bg-lime" />
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
