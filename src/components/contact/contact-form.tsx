"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { type z } from "zod";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { submitContactAction } from "@/lib/actions/public";
import { CONTACT_SUBJECTS, contactSchema, type ContactInput } from "@/lib/validation/contact";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";

export function ContactForm({ formToken }: { formToken: string }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm<ContactInput, unknown, z.output<typeof contactSchema>>({
    resolver: zodResolver(contactSchema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", phone: "", message: "", website: "", formToken },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await submitContactAction(values);
      if (result.ok) {
        setSent(true);
        reset();
        return;
      }
      setServerError(result.error);
      for (const [k, m] of Object.entries(result.fieldErrors ?? {})) setError(k as keyof ContactInput, { message: m });
    });
  });

  if (sent) {
    return (
      <div role="status" className="rounded-3xl border border-lime/30 bg-lime/10 p-8">
        <CheckCircle2 className="size-10 text-lime" aria-hidden="true" />
        <h2 className="mt-5 text-3xl font-extrabold">Message envoyé</h2>
        <p className="mt-3 text-paper/80">Merci ! Nous vous répondons dans les meilleurs délais.</p>
        <button type="button" onClick={() => setSent(false)} className="mt-6 text-sm font-semibold text-lime underline underline-offset-4">Envoyer un autre message</button>
      </div>
    );
  }

  const err = (n: keyof ContactInput) => errors[n]?.message as string | undefined;
  const a11y = (n: keyof ContactInput) => ({ "aria-invalid": Boolean(errors[n]), "aria-describedby": errors[n] ? `${n}-error` : undefined });
  const busy = isSubmitting || isPending;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-3xl border border-white/8 bg-ink-2 p-6 sm:p-8">
      {serverError ? (
        <div role="alert" className="flex gap-3 rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
          <AlertCircle className="size-5 shrink-0" aria-hidden="true" /> {serverError}
        </div>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nom complet" htmlFor="name" required error={err("name")}>
          <Input id="name" autoComplete="name" {...register("name")} {...a11y("name")} />
        </Field>
        <Field label="E-mail" htmlFor="email" required error={err("email")}>
          <Input id="email" type="email" autoComplete="email" {...register("email")} {...a11y("email")} />
        </Field>
        <Field label="Téléphone" htmlFor="phone" error={err("phone")}>
          <Input id="phone" type="tel" autoComplete="tel" {...register("phone")} {...a11y("phone")} />
        </Field>
        <Field label="Sujet" htmlFor="subject" required error={err("subject")}>
          <Select id="subject" defaultValue="" {...register("subject")} {...a11y("subject")}>
            <option value="" disabled>Choisissez…</option>
            {CONTACT_SUBJECTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Message" htmlFor="message" required error={err("message")}>
        <Textarea id="message" rows={6} {...register("message")} {...a11y("message")} />
      </Field>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website-contact">Site web</label>
        <input id="website-contact" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>
      <input type="hidden" {...register("formToken")} />
      <div>
        <label className="flex cursor-pointer gap-3 text-sm leading-relaxed text-paper/80">
          <Checkbox {...register("consent")} aria-invalid={Boolean(errors.consent)} />
          <span>
            J&apos;accepte que mes données soient utilisées pour répondre à mon message (<Link href="/politique-de-confidentialite" className="text-lime underline underline-offset-4">politique de confidentialité</Link>).
            <span className="text-lime" aria-hidden="true"> *</span>
          </span>
        </label>
        {errors.consent ? <p role="alert" className="mt-1.5 text-sm font-medium text-danger">{errors.consent.message}</p> : null}
      </div>
      <button type="submit" disabled={busy} className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-violet px-8 font-bold text-white transition-all hover:bg-violet-600 active:scale-[0.98] disabled:opacity-60">
        {busy ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Send className="size-5" aria-hidden="true" />}
        {busy ? "Envoi…" : "Envoyer le message"}
      </button>
    </form>
  );
}
