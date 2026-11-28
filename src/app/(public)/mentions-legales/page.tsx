import { LegalPage, legalMetadata } from "@/components/layout/legal-page";

export const revalidate = 300;
export const generateMetadata = () => legalMetadata("mentions-legales");

export default function Page() {
  return <LegalPage slug="mentions-legales" />;
}
