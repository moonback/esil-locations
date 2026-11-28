import { LegalPage, legalMetadata } from "@/components/layout/legal-page";

export const revalidate = 300;
export const generateMetadata = () => legalMetadata("conditions-generales-de-location");

export default function Page() {
  return <LegalPage slug="conditions-generales-de-location" />;
}
