import Link from "next/link";

export default function RootNotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <p className="font-display text-8xl font-extrabold">404</p>
        <p className="mt-4 text-muted">Page introuvable.</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-lime px-6 py-3 font-bold text-ink">Retour à l&apos;accueil</Link>
      </div>
    </main>
  );
}
