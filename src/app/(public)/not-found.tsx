import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="relative isolate overflow-hidden pt-[4.5rem]">
      <div aria-hidden="true" className="absolute top-10 left-1/2 -z-10 h-96 w-[50rem] -translate-x-1/2 rounded-full bg-violet/25 blur-[120px]" />
      <div className="container-x flex min-h-[70dvh] flex-col items-center justify-center py-20 text-center">
        <p className="text-outline font-display text-[clamp(6rem,22vw,16rem)] leading-none font-extrabold">404</p>
        <h1 className="mt-4 text-4xl font-extrabold sm:text-5xl">Cette page a quitté la piste.</h1>
        <p className="mt-4 max-w-xl text-lg text-muted">La page demandée n&apos;existe pas ou a été déplacée. Le catalogue, lui, est toujours là.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/catalogue" variant="lime" size="lg">Voir le catalogue</ButtonLink>
          <ButtonLink href="/" variant="outline" size="lg">Accueil</ButtonLink>
        </div>
      </div>
    </section>
  );
}
