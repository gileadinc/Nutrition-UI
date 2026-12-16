import type { Metadata } from "next";
import { SignupScreen } from "@/screens/public/Signup";

export const metadata: Metadata = { title: "Sign up", alternates: { canonical: "/signup" } };

export default function Page() {
  return <SignupScreen />;
}
