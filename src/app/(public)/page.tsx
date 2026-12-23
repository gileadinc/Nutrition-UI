import type { Metadata } from "next";
import { LandingPage } from "@/screens/landing/Landing";

const TITLE = "ForkThis! — Healthy Made Easier";
const DESCRIPTION =
  "Practical swaps, everyday recipes, low-pressure tracking, and free browsing — built by a doctor and someone who has lived it.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/" },
  twitter: { title: TITLE, description: DESCRIPTION },
};

export default function Page() {
  return <LandingPage />;
}
