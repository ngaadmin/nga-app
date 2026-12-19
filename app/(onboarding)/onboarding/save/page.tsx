import type { Metadata } from "next";
import { SaveBetaProgressForm } from "@/components/onboarding/save-beta-progress-form";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Save your progress",
  description:
    "Choose parent or learner, save this guest progress, and keep playing in Academy.",
};

export default function OnboardingSavePage() {
  return <SaveBetaProgressForm />;
}
