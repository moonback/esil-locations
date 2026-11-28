"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, Send, ShoppingBag } from "lucide-react";
import { EVENT_TYPES } from "@/config/business";
import { useCart } from "@/hooks/use-cart";
import { useCartSync } from "@/hooks/use-cart-sync";
import { useAvailability } from "@/hooks/use-availability";
import { submitQuoteAction } from "@/lib/actions/public";
import { formatCents } from "@/lib/utils/money";
import { buildQuoteRequestSchema, type QuoteRequest, type QuoteRequestInput } from "@/lib/validation/quote";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { ButtonLink } from "@/components/ui/button";
import { AvailabilityWarning, EstimateSummary, RemovedNotice } from "@/components/cart/cart-view";

export function QuoteForm({ formToken, today }: { formToken: string; today: string }) {
  const router = useRouter();
  const { cart, items, isReady, dispatch, estimate } = useCart();
  const lineCents = new Map(estimate.lines.map((l) => [l.key, l.lineCents]));
  const { removed } = useCartSync();
  const { availability } = useAvailability(items.map((i) => i.productId));
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const schema = useMemo(() => buildQuoteRequestSchema(today), [today]);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<QuoteRequestInput, unknown, QuoteRequest>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      firstName: "",
      lastName: "",
      company: "",
      email: "",
      phone: "",
      eventStartDate: "",
      eventEndDate: "",
      deliveryAddress: "",
      city: "",
      postalCode: "",
      comments: "",
      additionalInfo: "",
      items: [],
      website: "",
      formToken,
    },
  });

  useEffect(() => {
    setValue("items", items.map((i) => ({ productId: i.productId, quantity: i.quantity })), { shouldValidate: false });
  }, [items, setValue]);

  const start = useWatch({ control, name: "eventStartDate" });
  const end = useWatch({ control, name: "eventEndDate" });

  // Dates choisies dans le panier → formulaire (une fois), puis formulaire → panier.
  const prefilled = useRef(false);
  useEffect(() => {
    if (!isReady || prefilled.current) return;
    prefilled.current = true;
    if (cart.period?.start) setValue("eventStartDate", cart.period.start);
    if (cart.period?.end) setValue("eventEndDate", cart.period.end);
  }, [isReady, cart.period, setValue]);
  useEffect(() => {
    if (prefilled.current) dispatch({ type: "setPeriod", period: { start: start ?? "", end: end ?? "" } });
  }, [start, end, dispatch]);

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await submitQuoteAction(values);
      if (result.ok) {
        dispatch({ type: "clear" });
        router.push(`/devis/confirmation?ref=${encodeURIComponent(result.data.reference)}`);
        return;
      }
      setServerError(result.error);
      for (const [key, message] of Object.entries(result.fieldErrors ?? {})) {
        setError(key as keyof QuoteRequestInput, { message });
      }
    });
  });

  const err = (name: keyof QuoteRequestInput) => errors[name]?.message as string | undefined;
  const a11y = (name: keyof QuoteRequestInput) => ({ "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? `${name}-error` : undefined });
  const busy = isSubmitting || isPending;

  if (isReady && !items.length) {
    return (
      <div>
        <RemovedNotice names={removed} />
        <div className="grid place-items-center rounded-3xl border border-dashed border-white/15 px-6 py-20 text-center">
          <ShoppingBag className="size-12 text-muted" aria-hidden="true" />
          <h2 className="mt-6 text-3xl font-extrabold">Votre sélection est vide</h2>
          <p className="mt-3 max-w-lg text-muted">
            Ajoutez d&apos;abord les équipements souhaités à votre sélection. Pour une demande plus générale, utilisez le{" "}
            <Link href="/contact" className="text-lime underline underline-offset-4">formulaire de contact</Link>.
          </p>
          <ButtonLink href="/catalogue" variant="lime" size="lg" className="mt-8">Explorer le catalogue</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-10 lg:grid-cols-12" aria-describedby={serverError ? "quote-error" : undefined}>
      <div className="space-y-10 lg:col-span-8">
        <RemovedNotice names={removed} />
        {serverError ? (
          <div id="quote-error" role="alert" className="flex gap-3 rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
            <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
            {serverError}
          </div>
        ) : null}

        <fieldset className="rounded-3xl border border-white/8 bg-ink-2 p-6 sm:p-8">
          <legend className="sr-only">Vos coordonnées</legend>
          <h2 className="mb-6 font-sans text-xl font-bold tracking-normal"><span className="mr-2 text-lime">01</span>Vos coordonnées</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Prénom" htmlFor="firstName" required error={err("firstName")}>
              <Input id="firstName" autoComplete="given-name" {...register("firstName")} {...a11y("firstName")} />
            </Field>
            <Field label="Nom" htmlFor="lastName" required error={err("lastName")}>
              <Input id="lastName" autoComplete="family-name" {...register("lastName")} {...a11y("lastName")} />
            </Field>
            <Field label="Entreprise / association" htmlFor="company" error={err("company")} className="sm:col-span-2">
              <Input id="company" autoComplete="organization" {...register("company")} {...a11y("company")} />
            </Field>
            <Field label="E-mail" htmlFor="email" required error={err("email")}>
              <Input id="email" type="email" autoComplete="email" {...register("email")} {...a11y("email")} />
            </Field>
            <Field label="Téléphone" htmlFor="phone" required error={err("phone")}>
              <Input id="phone" type="tel" autoComplete="tel" {...register("phone")} {...a11y("phone")} />
            </Field>
          </div>
        </fieldset>

        <fieldset className="rounded-3xl border border-white/8 bg-ink-2 p-6 sm:p-8">
          <legend className="sr-only">Votre événement</legend>
          <h2 className="mb-6 font-sans text-xl font-bold tracking-normal"><span className="mr-2 text-lime">02</span>Votre événement</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Type d'événement" htmlFor="eventType" required error={err("eventType")} className="sm:col-span-2">
              <Select id="eventType" defaultValue="" {...register("eventType")} {...a11y("eventType")}>
                <option value="" disabled>Choisissez…</option>
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
            </Field>
            <Field label="Date de début" htmlFor="eventStartDate" required error={err("eventStartDate")}>
              <Input id="eventStartDate" type="date" min={today} {...register("eventStartDate")} {...a11y("eventStartDate")} />
            </Field>
            <Field label="Date de fin" htmlFor="eventEndDate" required error={err("eventEndDate")}>
              <Input id="eventEndDate" type="date" min={start || today} {...register("eventEndDate")} {...a11y("eventEndDate")} />
            </Field>
            <Field label="Adresse de livraison" htmlFor="deliveryAddress" required error={err("deliveryAddress")} className="sm:col-span-2">
              <Input id="deliveryAddress" autoComplete="street-address" {...register("deliveryAddress")} {...a11y("deliveryAddress")} />
            </Field>
            <Field label="Code postal" htmlFor="postalCode" required error={err("postalCode")}>
              <Input id="postalCode" inputMode="numeric" autoComplete="postal-code" maxLength={5} {...register("postalCode")} {...a11y("postalCode")} />
            </Field>
            <Field label="Ville" htmlFor="city" required error={err("city")}>
              <Input id="city" autoComplete="address-level2" {...register("city")} {...a11y("city")} />
            </Field>
          </div>
        </fieldset>

        <fieldset className="rounded-3xl border border-white/8 bg-ink-2 p-6 sm:p-8">
          <legend className="sr-only">Précisions</legend>
          <h2 className="mb-6 font-sans text-xl font-bold tracking-normal"><span className="mr-2 text-lime">03</span>Précisions</h2>
          <div className="grid gap-5">
            <Field label="Commentaires" htmlFor="comments" error={err("comments")} hint="Nombre d'invités, horaires, configuration du lieu…">
              <Textarea id="comments" rows={4} {...register("comments")} {...a11y("comments")} />
            </Field>
            <Field label="Informations complémentaires" htmlFor="additionalInfo" error={err("additionalInfo")} hint="Accès (étage, ascenseur), installation souhaitée, contraintes particulières…">
              <Textarea id="additionalInfo" rows={3} {...register("additionalInfo")} {...a11y("additionalInfo")} />
            </Field>
            {/* Pot de miel anti-robot : invisible pour les humains */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="website">Site web</label>
              <input id="website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
            </div>
            <input type="hidden" {...register("formToken")} />
            <div>
              <label className="flex cursor-pointer gap-3 text-sm leading-relaxed text-paper/80">
                <Checkbox {...register("consent")} aria-invalid={Boolean(errors.consent)} aria-describedby={errors.consent ? "consent-error" : undefined} />
                <span>
                  J&apos;accepte que mes données soient utilisées pour traiter ma demande de devis, conformément à la{" "}
                  <Link href="/politique-de-confidentialite" className="text-lime underline underline-offset-4" target="_blank">politique de confidentialité</Link>.
                  <span className="text-lime" aria-hidden="true"> *</span>
                </span>
              </label>
              {errors.consent ? <p id="consent-error" role="alert" className="mt-1.5 text-sm font-medium text-danger">{errors.consent.message}</p> : null}
            </div>
          </div>
        </fieldset>
      </div>

      <aside className="lg:col-span-4">
        <div className="sticky top-24 space-y-5 rounded-3xl border border-white/10 bg-ink-2 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-lg font-bold tracking-normal">Votre sélection</h2>
            <Link href="/panier" className="text-sm font-semibold text-lime hover:underline">Modifier</Link>
          </div>
          {!isReady ? (
            <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
          ) : (
            <ul className="max-h-72 space-y-3 overflow-y-auto pr-1 text-sm">
              {items.map((i) => (
                <li key={i.productId} className="flex justify-between gap-3">
                  <span className="line-clamp-2">
                    <span className="font-bold text-lime">{i.quantity}×</span> {i.name}
                    <AvailabilityWarning quantity={i.quantity} available={availability?.[i.productId]} />
                  </span>
                  <span className="shrink-0 text-muted">{i.unitCents === null ? "sur devis" : formatCents(lineCents.get(i.productId) ?? 0)}</span>
                </li>
              ))}
            </ul>
          )}
          {errors.items ? <p role="alert" className="text-sm font-medium text-danger">{errors.items.message ?? "Vérifiez votre sélection."}</p> : null}
          <div className="border-t border-white/8 pt-5">
            <EstimateSummary compact />
          </div>
          <button type="submit" disabled={busy || !isReady} className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-lime text-base font-bold text-ink transition-all hover:bg-lime-600 active:scale-[0.98] disabled:opacity-60">
            {busy ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Send className="size-5" aria-hidden="true" />}
            {busy ? "Envoi en cours…" : "Envoyer ma demande"}
          </button>
          <p className="text-xs leading-relaxed text-muted">
            Votre demande ne constitue pas une réservation ferme. Nous vérifions la disponibilité et vous adressons un devis détaillé.
          </p>
        </div>
      </aside>
    </form>
  );
}
