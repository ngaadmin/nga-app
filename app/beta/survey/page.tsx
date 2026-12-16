import type { Metadata } from "next";
import { WrapUpSurvey } from "@/components/beta/wrap-up-survey";

export const metadata: Metadata = {
  title: { absolute: "Quick wrap-up survey | NextGenAchiever$" },
  robots: { index: false, follow: false },
};

export default function WrapUpSurveyPage() {
  return <WrapUpSurvey />;
}
