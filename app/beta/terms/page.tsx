import type { Metadata } from "next";
import { OnboardingHeader } from "@/components/onboarding/onboarding-header";
import { PrivacyPolicyView } from "@/components/legal/privacy-policy-view";
import { loadBetaTerms } from "@/lib/legal/load-beta-terms";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Beta Terms",
  description: "The terms for the NextGenAchiever$ beta test.",
  robots: { index: false, follow: false },
};

export default function BetaTermsPage() {
  const blocks = loadBetaTerms();

  return (
    <div className="flex min-h-dvh w-full max-w-full flex-col overflow-x-hidden bg-white">
      <OnboardingHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-8">
        <PrivacyPolicyView blocks={blocks} />
      </main>
    </div>
  );
}
