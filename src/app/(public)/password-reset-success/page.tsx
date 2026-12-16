import type { Metadata } from "next";
import { PasswordResetSuccessScreen } from "@/screens/public/Status";

export const metadata: Metadata = {
  title: "Password reset",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <PasswordResetSuccessScreen />;
}
