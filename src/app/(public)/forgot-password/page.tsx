import type { Metadata } from "next";
import { ForgotPasswordScreen } from "@/screens/public/ForgotPassword";

export const metadata: Metadata = {
  title: "Forgot password",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ForgotPasswordScreen />;
}
