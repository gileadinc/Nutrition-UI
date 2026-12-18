import { LegalDocPage, legalMetadata } from "@/screens/public/LegalDocPage";

export const metadata = legalMetadata("disclaimer");

export default function Page() {
  return <LegalDocPage doc="disclaimer" />;
}
