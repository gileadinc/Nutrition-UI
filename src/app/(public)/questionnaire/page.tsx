import type { Metadata } from "next";
import { QuestionnaireScreen } from "@/screens/public/Questionnaire";

export const metadata: Metadata = {
  title: "Questionnaire",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <QuestionnaireScreen />;
}
