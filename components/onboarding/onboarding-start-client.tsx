"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { rememberBetaTesterEntry } from "@/lib/beta/beta-tester-entry";
import { BetaParentEmailCapture } from "@/components/onboarding/beta-parent-email-capture";
import { CohortTrackPicker } from "@/components/onboarding/cohort-track-picker";
import { OnboardingFreshStartReset } from "@/components/onboarding/onboarding-fresh-start-reset";
import { OnboardingPersonalizationFresh } from "@/components/onboarding/onboarding-personalization-fresh";
import { SearchParamsBoundary } from "@/components/ui/search-params-boundary";

function BetaQueryCapture() {
  const params = useSearchParams();
  useEffect(() => {
    if (params.get("beta") === "1") rememberBetaTesterEntry();
  }, [params]);
  return null;
}

/** Client orchestration for `/onboarding/start`. Avatars stay until a tap. */
export function OnboardingStartClient() {
  return (
    <>
      <BetaParentEmailCapture />
      <SearchParamsBoundary>
        <BetaQueryCapture />
        <OnboardingFreshStartReset />
        <OnboardingPersonalizationFresh />
      </SearchParamsBoundary>
      <CohortTrackPicker />
    </>
  );
}
