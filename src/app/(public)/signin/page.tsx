import type { Metadata } from "next";
import { LoginScreen } from "@/screens/public/Login";

export const metadata: Metadata = { title: "Sign in", alternates: { canonical: "/signin" } };

export default function Page() {
  return <LoginScreen />;
}
