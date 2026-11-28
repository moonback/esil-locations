"use client";

import { useActionState } from "react";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { requestLoginLinkAction, type LoginLinkState } from "@/lib/actions/customer";
import { Field, Input } from "@/components/ui/form";

export function CustomerLoginForm() {
  const [state, action, pending] = useActionState<LoginLinkState, FormData>(requestLoginLinkAction, { status: "idle", message: null, email: "" });

  if (state.status === "sent") {
    return (
      <div role="status" className="rounded-3xl border border-lime/30 bg-lime/10 p-8">
        <CheckCircle2 className="size-10 text-lime" aria-hidden="true" />
        <h2 className="mt-5 text-2xl font-extrabold">Vérifiez votre boîte mail</h2>
        <p className="mt-3 text-paper/80">
          Si l&apos;adresse <strong>{state.email}</strong> est valide, un lien de connexion vient de lui être envoyé. Il est valable 15 minutes.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5 rounded-3xl border border-white/8 bg-ink-2 p-6 sm:p-8">
      {state.message ? (
        <p role="alert" className="rounded-2xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">{state.message}</p>
      ) : null}
      <Field label="Adresse e-mail utilisée pour vos demandes" htmlFor="customer-email">
        <Input id="customer-email" name="email" type="email" autoComplete="email" defaultValue={state.email} required />
      </Field>
      <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-lime font-bold text-ink transition-colors hover:bg-lime-600 disabled:opacity-60">
        {pending ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Mail className="size-5" aria-hidden="true" />}
        Recevoir mon lien de connexion
      </button>
      <p className="text-xs leading-relaxed text-muted">Pas de mot de passe : nous vous envoyons un lien de connexion à usage unique.</p>
    </form>
  );
}
