import { type Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminSidebar, type NavItem } from "@/components/admin/sidebar";
import { ROLE_LABELS } from "@/config/business";
import { getCurrentUser } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";

export const metadata: Metadata = { title: { default: "Administration", template: "%s — Admin ESIL" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/connexion");
  const [newQuotes, newMessages] = await Promise.all([
    prisma.quote.count({ where: { status: "NEW" } }),
    prisma.contactMessage.count({ where: { status: "NEW" } }),
  ]);
  const all: (NavItem & { show: boolean })[] = [
    { href: "/admin", label: "Tableau de bord", icon: "LayoutDashboard", show: can(user.role, "dashboard:view") },
    { href: "/admin/devis", label: "Demandes de devis", icon: "Inbox", badge: newQuotes, show: can(user.role, "quotes:view") },
    { href: "/admin/messages", label: "Messages", icon: "Mail", badge: newMessages, show: can(user.role, "messages:view") },
    { href: "/admin/produits", label: "Produits", icon: "Package", show: can(user.role, "products:manage") },
    { href: "/admin/categories", label: "Catégories", icon: "FolderTree", show: can(user.role, "categories:manage") },
    { href: "/admin/contenus", label: "Contenus", icon: "FileText", show: can(user.role, "content:manage") },
    { href: "/admin/import", label: "Import WooCommerce", icon: "Upload", show: can(user.role, "import:run") },
    { href: "/admin/redirections", label: "Redirections SEO", icon: "ArrowLeftRight", show: can(user.role, "redirects:manage") },
    { href: "/admin/reglages", label: "Réglages", icon: "Settings", show: can(user.role, "settings:manage") },
    { href: "/admin/utilisateurs", label: "Utilisateurs", icon: "Users", show: can(user.role, "users:manage") },
    { href: "/admin/journal", label: "Journal", icon: "ScrollText", show: can(user.role, "users:manage") },
  ];
  return (
    <div className="min-h-dvh">
      <AdminSidebar items={all.filter((i) => i.show).map(({ show: _s, ...i }) => i)} user={{ name: user.name, role: ROLE_LABELS[user.role] }} />
      <div className="lg:pl-64">
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-10">{children}</main>
      </div>
    </div>
  );
}
