import type { Metadata } from "next";
import { OAuthCallbackScreen } from "@/screens/public/OAuthCallback";

export const metadata: Metadata = {
  title: "Signing in…",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <OAuthCallbackScreen />;
}
