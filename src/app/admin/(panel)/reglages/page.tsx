import { SettingsForm } from "@/components/admin/site-forms";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export const metadata = { title: "Réglages" };

export default async function SettingsPage() {
  await requirePagePermission("settings:manage");
  const s = await prisma.siteSettings.findUnique({ where: { id: "default" } });
  const v = (x: string | null | undefined) => x ?? "";
  const provider = (process.env.EMAIL_PROVIDER || "console").toLowerCase();
  return (
    <>
      <AdminHeader title="Réglages" description="Coordonnées, informations légales et paramètres d'affichage." />
      <p className="mb-6 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
        Envoi des e-mails : <strong>{provider === "console" ? "mode test (aucun envoi, journalisation uniquement)" : provider.toUpperCase()}</strong>. Le fournisseur se configure par variables d&apos;environnement (voir la documentation de déploiement).
      </p>
      <Panel>
        <SettingsForm
          defaults={{
            companyName: s?.companyName ?? "ESIL Locations",
            tagline: v(s?.tagline), phone: v(s?.phone), email: v(s?.email), notificationEmail: v(s?.notificationEmail),
            addressLine: v(s?.addressLine), postalCode: v(s?.postalCode), city: v(s?.city), openingHours: v(s?.openingHours), serviceArea: v(s?.serviceArea),
            legalName: v(s?.legalName), siret: v(s?.siret), vatNumber: v(s?.vatNumber),
            facebookUrl: v(s?.facebookUrl), instagramUrl: v(s?.instagramUrl), tiktokUrl: v(s?.tiktokUrl), linkedinUrl: v(s?.linkedinUrl),
            defaultMetaTitle: v(s?.defaultMetaTitle), defaultMetaDescription: v(s?.defaultMetaDescription), priceDisplayNote: v(s?.priceDisplayNote),
          }}
        />
      </Panel>
    </>
  );
}
