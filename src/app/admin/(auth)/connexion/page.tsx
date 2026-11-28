import { type Metadata } from "next";
import { LoginForm } from "@/components/admin/login-form";
import { LogoMark } from "@/components/layout/logo";

export const metadata: Metadata = { title: "Connexion — Administration", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ retour?: string }> }) {
  const { retour } = await searchParams;
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden p-6">
      <div aria-hidden="true" className="absolute top-0 left-1/2 -z-10 h-[30rem] w-[60rem] -translate-x-1/2 rounded-full bg-violet/25 blur-[130px]" />
      <div className="w-full max-w-md rounded-[2rem] border border-white/10 bg-ink-2/90 p-8 shadow-lift backdrop-blur sm:p-10">
        <LogoMark className="size-12" />
        <h1 className="mt-6 text-3xl font-extrabold">Back-office ESIL</h1>
        <p className="mt-2 text-muted">Connectez-vous pour gérer le catalogue et les demandes.</p>
        <LoginForm retour={typeof retour === "string" ? retour : "/admin"} />
      </div>
    </main>
  );
}
