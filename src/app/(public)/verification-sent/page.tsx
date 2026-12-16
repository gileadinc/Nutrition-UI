import type { Metadata } from "next";
import { VerificationSentScreen } from "@/screens/public/Status";

export const metadata: Metadata = {
  title: "Verification sent",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <VerificationSentScreen />;
}
