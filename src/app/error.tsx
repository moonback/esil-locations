"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="max-w-md">
        <h1 className="text-4xl font-extrabold">Une erreur est survenue</h1>
        <p className="mt-4 text-muted">Le problème a été enregistré. Vous pouvez réessayer dans un instant.</p>
        {error.digest ? <p className="mt-2 font-mono text-xs text-muted-2">Code : {error.digest}</p> : null}
        <button type="button" onClick={reset} className="mt-8 rounded-full bg-lime px-6 py-3 font-bold text-ink">Réessayer</button>
      </div>
    </main>
  );
}
