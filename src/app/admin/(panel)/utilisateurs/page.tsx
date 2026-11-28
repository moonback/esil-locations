import { CreateUserForm, EditUserForm } from "@/components/admin/site-forms";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ROLE_LABELS } from "@/config/business";
import { requirePagePermission } from "@/lib/auth/guards";
import { listUsers } from "@/lib/services/users";
import { formatDateTime } from "@/lib/utils/dates";

export const metadata = { title: "Utilisateurs" };

export default async function UsersPage() {
  const me = await requirePagePermission("users:manage");
  const users = await listUsers();
  return (
    <>
      <AdminHeader title="Utilisateurs" description="Administrateur : tous les droits. Éditeur : catalogue, catégories, contenus et suivi des devis (sans suppression, réglages, import ni gestion des comptes)." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Comptes" className="xl:col-span-2">
          <ul className="divide-y divide-white/8">
            {users.map((u) => (
              <li key={u.id} className="space-y-3 rounded-2xl px-3 py-4 transition-colors hover:bg-white/[0.025]">
                <p className="text-sm"><strong className="font-semibold">{u.email}</strong> <span className="text-muted"> · {ROLE_LABELS[u.role]} · {u.isActive ? "Actif" : "Désactivé"} · dernière connexion : {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "jamais"}</span></p>
                <EditUserForm user={{ id: u.id, name: u.name, role: u.role, isActive: u.isActive }} isSelf={u.id === me.id} />
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Nouveau compte">
          <CreateUserForm />
        </Panel>
      </div>
    </>
  );
}
