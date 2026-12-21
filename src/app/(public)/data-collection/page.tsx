import { LegalDocPage, legalMetadata } from "@/screens/public/LegalDocPage";

export const metadata = legalMetadata("data");

export default function Page() {
  return <LegalDocPage doc="data" />;
}
