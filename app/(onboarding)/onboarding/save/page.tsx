import type { Metadata } from "next";
import { SaveBetaProgressForm } from "@/components/onboarding/save-beta-progress-form";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Save your progress",
  description:
    "Create a parent login and a learner login, then keep playing in Academy.",
};

export default function OnboardingSavePage() {
  return <SaveBetaProgressForm />;
}
