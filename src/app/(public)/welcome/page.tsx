import type { Metadata } from "next";
import { WelcomeScreen } from "@/screens/public/Welcome";

export const metadata: Metadata = { title: "Welcome", alternates: { canonical: "/welcome" } };

export default function Page() {
  return <WelcomeScreen />;
}
