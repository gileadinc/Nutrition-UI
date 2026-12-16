import type { Metadata } from "next";
import { OnboardingCarousel } from "@/screens/public/Carousel";

export const metadata: Metadata = {
  title: "Onboarding",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <OnboardingCarousel />;
}
