import type { Metadata } from "next";
import { EmailVerifiedScreen } from "@/screens/public/Status";

export const metadata: Metadata = {
  title: "Email verified",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <EmailVerifiedScreen />;
}
