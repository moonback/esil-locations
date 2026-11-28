import { LegalPage, legalMetadata } from "@/components/layout/legal-page";

export const revalidate = 300;
export const generateMetadata = () => legalMetadata("politique-de-confidentialite");

export default function Page() {
  return <LegalPage slug="politique-de-confidentialite" />;
}
