import { LegalDocPage, legalMetadata } from "@/screens/public/LegalDocPage";

export const metadata = legalMetadata("terms");

export default function Page() {
  return <LegalDocPage doc="terms" />;
}
