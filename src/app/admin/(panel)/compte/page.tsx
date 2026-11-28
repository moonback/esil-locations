import { ChangePasswordForm } from "@/components/admin/site-forms";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ROLE_LABELS } from "@/config/business";
import { requirePagePermission } from "@/lib/auth/guards";

export const metadata = { title: "Mon compte" };

export default async function AccountPage() {
  const user = await requirePagePermission("dashboard:view");
  return (
    <>
      <AdminHeader title="Mon compte" description={`${user.name} · ${user.email} · ${ROLE_LABELS[user.role]}`} />
      <Panel title="Mot de passe" className="max-w-lg">
        <ChangePasswordForm />
      </Panel>
    </>
  );
}
