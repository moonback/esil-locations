"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  changeOwnPasswordAction,
  createUserAction,
  deleteUserAction,
  removeHeroImageAction,
  saveAboutAction,
  saveHomepageAction,
  savePageAction,
  saveSettingsAction,
  setMessageStatusAction,
  updateUserAction,
  uploadHeroImageAction,
} from "@/lib/actions/admin/site";
import { type ActionState } from "@/lib/actions/admin/types";
import { ActionForm, ActionMessage, FieldErr, SubmitButton } from "./form-controls";
import { adminInput } from "./ui";
import { cn } from "@/lib/utils/cn";

const label = "mb-1.5 block text-sm font-semibold";

function TextField({ state, name, title, defaultValue, hint, type = "text", maxLength, textarea, rows = 3, mono, required }: {
  state: ActionState; name: string; title: string; defaultValue?: string | null; hint?: string; type?: string; maxLength?: number; textarea?: boolean; rows?: number; mono?: boolean; required?: boolean;
}) {
  const id = `f-${name}`;
  return (
    <div>
      <label htmlFor={id} className={label}>{title}{required ? " *" : ""}</label>
      {textarea ? (
        <textarea id={id} name={name} defaultValue={defaultValue ?? ""} rows={rows} maxLength={maxLength} className={cn(adminInput, "h-auto w-full py-2", mono && "font-mono text-xs")} />
      ) : (
        <input id={id} name={name} type={type} defaultValue={defaultValue ?? ""} maxLength={maxLength} required={required} className={cn(adminInput, "w-full")} />
      )}
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
      <FieldErr state={state} name={name} />
    </div>
  );
}

export type HomepageDefaults = { heroEyebrow: string; heroTitle: string; heroSubtitle: string; introTitle: string; introText: string; ctaTitle: string; ctaText: string; stats: { value: string; label: string }[] };

export function HomepageForm({ defaults }: { defaults: HomepageDefaults }) {
  const [stats, setStats] = useState(defaults.stats.length ? defaults.stats : []);
  return (
    <ActionForm action={saveHomepageAction} className="space-y-4">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <TextField state={state} name="heroEyebrow" title="Accroche (au-dessus du titre)" defaultValue={defaults.heroEyebrow} maxLength={80} />
          <TextField state={state} name="heroTitle" title="Titre principal" defaultValue={defaults.heroTitle} maxLength={160} hint="Le dernier mot est mis en valeur par un dégradé." />
          <TextField state={state} name="heroSubtitle" title="Sous-titre" defaultValue={defaults.heroSubtitle} textarea maxLength={400} />
          <TextField state={state} name="introTitle" title="Titre de présentation" defaultValue={defaults.introTitle} maxLength={160} />
          <TextField state={state} name="introText" title="Texte de présentation" defaultValue={defaults.introText} textarea rows={5} maxLength={2000} />
          <TextField state={state} name="ctaTitle" title="Titre de l'appel à l'action" defaultValue={defaults.ctaTitle} maxLength={160} />
          <TextField state={state} name="ctaText" title="Texte de l'appel à l'action" defaultValue={defaults.ctaText} textarea maxLength={600} />
          <fieldset className="space-y-2">
            <legend className={label}>Chiffres clés (4 max, uniquement des données vérifiées)</legend>
            {stats.map((s, i) => (
              <div key={i} className="flex gap-2">
                <input name="statValue" defaultValue={s.value} placeholder="ex. 15 ans" aria-label="Valeur" className={cn(adminInput, "w-32")} />
                <input name="statLabel" defaultValue={s.label} placeholder="ex. d'expérience" aria-label="Libellé" className={cn(adminInput, "flex-1")} />
                <button type="button" onClick={() => setStats((x) => x.filter((_, j) => j !== i))} className="grid size-11 place-items-center rounded-xl text-muted hover:text-danger" aria-label="Retirer"><Trash2 className="size-4" /></button>
              </div>
            ))}
            {stats.length < 4 ? (
              <button type="button" onClick={() => setStats((x) => [...x, { value: "", label: "" }])} className="inline-flex items-center gap-1 text-sm font-semibold text-lime"><Plus className="size-4" /> Ajouter un chiffre</button>
            ) : null}
            <p className="text-xs text-muted">Le nombre de références du catalogue est affiché automatiquement.</p>
          </fieldset>
          <SubmitButton>Enregistrer l&apos;accueil</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function HeroImageForm({ current }: { current: string | null }) {
  return (
    <div className="space-y-3">
      <ActionForm action={uploadHeroImageAction} resetOnSuccess className="flex flex-wrap items-center gap-3">
        {(state) => (
          <>
            <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/avif" aria-label="Visuel d'accueil" className="text-sm file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-paper" />
            <SubmitButton variant="outline">Téléverser</SubmitButton>
            <ActionMessage state={state} />
          </>
        )}
      </ActionForm>
      {current ? (
        <ActionForm action={removeHeroImageAction} confirm="Retirer le visuel d'accueil ?">
          {() => <SubmitButton variant="ghost">Retirer le visuel actuel</SubmitButton>}
        </ActionForm>
      ) : <p className="text-xs text-muted">Aucun visuel : l&apos;accueil affiche ses faisceaux lumineux graphiques. Utilisez uniquement des photos dont ESIL détient les droits.</p>}
    </div>
  );
}

export function AboutForm({ defaults }: { defaults: { title: string; intro: string; body: string } }) {
  return (
    <ActionForm action={saveAboutAction} className="space-y-4">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <TextField state={state} name="title" title="Titre" defaultValue={defaults.title} maxLength={160} />
          <TextField state={state} name="intro" title="Introduction" defaultValue={defaults.intro} textarea maxLength={1000} />
          <TextField state={state} name="body" title="Contenu (HTML simple)" defaultValue={defaults.body} textarea rows={12} mono />
          <SubmitButton>Enregistrer</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function PageForm({ slug, defaults }: { slug: string; defaults: { title: string; content: string; metaDescription: string; isPublished: boolean; needsReview: boolean } }) {
  return (
    <ActionForm action={savePageAction.bind(null, slug)} className="space-y-4">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <TextField state={state} name="title" title="Titre" defaultValue={defaults.title} required maxLength={160} />
          <TextField state={state} name="content" title="Contenu (HTML simple : h2, h3, p, ul, li, strong, a)" defaultValue={defaults.content} textarea rows={22} mono />
          <TextField state={state} name="metaDescription" title="Meta description" defaultValue={defaults.metaDescription} maxLength={170} />
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="isPublished" defaultChecked={defaults.isPublished} className="size-4 accent-lime" /> Publiée</label>
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="needsReview" defaultChecked={defaults.needsReview} className="size-4 accent-lime" /> À compléter / à valider (alerte sur le tableau de bord)</label>
          <SubmitButton>Enregistrer la page</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export type SettingsDefaults = Record<
  "companyName" | "tagline" | "phone" | "email" | "notificationEmail" | "addressLine" | "postalCode" | "city" | "openingHours" | "serviceArea" | "legalName" | "siret" | "vatNumber" | "facebookUrl" | "instagramUrl" | "tiktokUrl" | "linkedinUrl" | "defaultMetaTitle" | "defaultMetaDescription" | "priceDisplayNote",
  string
>;

export function SettingsForm({ defaults }: { defaults: SettingsDefaults }) {
  return (
    <ActionForm action={saveSettingsAction} className="space-y-8">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-3 text-lg font-bold">Identité et coordonnées</legend>
            <TextField state={state} name="companyName" title="Nom commercial" defaultValue={defaults.companyName} required />
            <TextField state={state} name="tagline" title="Signature" defaultValue={defaults.tagline} />
            <TextField state={state} name="phone" title="Téléphone" defaultValue={defaults.phone} />
            <TextField state={state} name="email" title="E-mail public" type="email" defaultValue={defaults.email} />
            <TextField state={state} name="notificationEmail" title="E-mail de réception des demandes" type="email" defaultValue={defaults.notificationEmail} hint="Reçoit les nouvelles demandes de devis et messages. À défaut : variable EMAIL_NOTIFICATION_TO, puis e-mail public." />
            <TextField state={state} name="addressLine" title="Adresse" defaultValue={defaults.addressLine} />
            <TextField state={state} name="postalCode" title="Code postal" defaultValue={defaults.postalCode} />
            <TextField state={state} name="city" title="Ville" defaultValue={defaults.city} />
            <TextField state={state} name="openingHours" title="Horaires" defaultValue={defaults.openingHours} textarea />
            <TextField state={state} name="serviceArea" title="Zone d'intervention" defaultValue={defaults.serviceArea} textarea />
          </fieldset>
          <fieldset className="grid gap-4 md:grid-cols-3">
            <legend className="mb-3 text-lg font-bold">Informations légales</legend>
            <TextField state={state} name="legalName" title="Raison sociale" defaultValue={defaults.legalName} />
            <TextField state={state} name="siret" title="SIRET" defaultValue={defaults.siret} />
            <TextField state={state} name="vatNumber" title="N° TVA" defaultValue={defaults.vatNumber} />
          </fieldset>
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-3 text-lg font-bold">Réseaux sociaux (URL https://)</legend>
            <TextField state={state} name="facebookUrl" title="Facebook" defaultValue={defaults.facebookUrl} />
            <TextField state={state} name="instagramUrl" title="Instagram" defaultValue={defaults.instagramUrl} />
            <TextField state={state} name="tiktokUrl" title="TikTok" defaultValue={defaults.tiktokUrl} />
            <TextField state={state} name="linkedinUrl" title="LinkedIn" defaultValue={defaults.linkedinUrl} />
          </fieldset>
          <fieldset className="grid gap-4">
            <legend className="mb-3 text-lg font-bold">SEO et tarifs</legend>
            <TextField state={state} name="defaultMetaTitle" title="Titre SEO de l'accueil" defaultValue={defaults.defaultMetaTitle} maxLength={70} />
            <TextField state={state} name="defaultMetaDescription" title="Meta description de l'accueil" defaultValue={defaults.defaultMetaDescription} maxLength={170} />
            <TextField state={state} name="priceDisplayNote" title="Mention près des tarifs" defaultValue={defaults.priceDisplayNote} maxLength={240} />
          </fieldset>
          <SubmitButton>Enregistrer les réglages</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function MessageStatusButtons({ id, status }: { id: string; status: string }) {
  return (
    <div className="flex gap-2">
      {status !== "READ" ? (
        <ActionForm action={setMessageStatusAction.bind(null, id, "READ")}>{() => <SubmitButton variant="outline" className="h-9 px-3 text-xs">Marquer lu</SubmitButton>}</ActionForm>
      ) : null}
      {status !== "ARCHIVED" ? (
        <ActionForm action={setMessageStatusAction.bind(null, id, "ARCHIVED")}>{() => <SubmitButton variant="ghost" className="h-9 px-3 text-xs">Archiver</SubmitButton>}</ActionForm>
      ) : (
        <ActionForm action={setMessageStatusAction.bind(null, id, "NEW")}>{() => <SubmitButton variant="ghost" className="h-9 px-3 text-xs">Désarchiver</SubmitButton>}</ActionForm>
      )}
    </div>
  );
}

export function CreateUserForm() {
  return (
    <ActionForm action={createUserAction} resetOnSuccess className="space-y-3">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <TextField state={state} name="name" title="Nom" required />
          <TextField state={state} name="email" title="E-mail" type="email" required />
          <div>
            <label htmlFor="new-role" className={label}>Rôle</label>
            <select id="new-role" name="role" className={cn(adminInput, "w-full")} defaultValue="EDITOR">
              <option value="EDITOR">Éditeur (catalogue, contenus, devis)</option>
              <option value="ADMIN">Administrateur (tous les droits)</option>
            </select>
          </div>
          <TextField state={state} name="password" title="Mot de passe initial" type="password" hint="12 caractères min., majuscules, minuscules et chiffres. À transmettre de façon sécurisée." required />
          <SubmitButton>Créer le compte</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function EditUserForm({ user, isSelf }: { user: { id: string; name: string; role: string; isActive: boolean }; isSelf: boolean }) {
  return (
    <div className="flex flex-wrap items-start gap-3">
      <ActionForm action={updateUserAction.bind(null, user.id)} className="flex flex-1 flex-wrap items-center gap-2">
        {(state) => (
          <>
            <input name="name" defaultValue={user.name} aria-label="Nom" className={cn(adminInput, "w-40")} />
            <select name="role" defaultValue={user.role} aria-label="Rôle" className={adminInput}>
              <option value="EDITOR">Éditeur</option>
              <option value="ADMIN">Administrateur</option>
            </select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={user.isActive} className="size-4 accent-lime" /> Actif</label>
            <input name="password" type="password" placeholder="Nouveau mot de passe" aria-label="Nouveau mot de passe" autoComplete="new-password" className={cn(adminInput, "w-48")} />
            <SubmitButton variant="outline" className="h-11">Enregistrer</SubmitButton>
            {state.message ? <span className={cn("text-xs", state.ok ? "text-success" : "text-danger")}>{state.fieldErrors ? Object.values(state.fieldErrors)[0] : state.message}</span> : null}
          </>
        )}
      </ActionForm>
      {!isSelf ? (
        <ActionForm action={deleteUserAction.bind(null, user.id)} confirm={`Supprimer le compte de ${user.name} ?`}>
          {(state) => (
            <>
              <SubmitButton variant="danger" className="h-11">Supprimer</SubmitButton>
              {state.message && !state.ok ? <p className="text-xs text-danger">{state.message}</p> : null}
            </>
          )}
        </ActionForm>
      ) : null}
    </div>
  );
}

export function ChangePasswordForm() {
  return (
    <ActionForm action={changeOwnPasswordAction} resetOnSuccess className="space-y-3">
      {(state) => (
        <>
          <ActionMessage state={state} />
          <TextField state={state} name="current" title="Mot de passe actuel" type="password" required />
          <TextField state={state} name="password" title="Nouveau mot de passe" type="password" required />
          <SubmitButton variant="outline">Changer mon mot de passe</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
