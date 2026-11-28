import { notFound } from "next/navigation";
import { PageForm } from "@/components/admin/site-forms";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { requirePagePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export const metadata = { title: "Modifier une page" };

export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  await requirePagePermission("content:manage");
  const { slug } = await params;
  const page = await prisma.page.findUnique({ where: { slug } });
  if (!page) notFound();
  return (
    <>
      <AdminHeader title={page.title} back={{ href: "/admin/contenus", label: "Contenus" }} actions={<ButtonLink href={`/${page.slug}`} target="_blank" variant="ghost">Voir la page</ButtonLink>} />
      <Panel>
        <PageForm slug={page.slug} defaults={{ title: page.title, content: page.content, metaDescription: page.metaDescription ?? "", isPublished: page.isPublished, needsReview: page.needsReview }} />
      </Panel>
    </>
  );
}
