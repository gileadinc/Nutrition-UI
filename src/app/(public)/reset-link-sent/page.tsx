import type { Metadata } from "next";
import { ResetLinkSentScreen } from "@/screens/public/Status";

export const metadata: Metadata = {
  title: "Reset link sent",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ResetLinkSentScreen />;
}
