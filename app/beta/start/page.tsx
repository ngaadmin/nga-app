import type { Metadata } from "next";
import Image from "next/image";
import { BetaStartLink } from "@/components/beta/beta-start-link";
import { OnboardingHeader } from "@/components/onboarding/onboarding-header";
import { BETA_START_COPY } from "@/lib/beta/start-copy";

const PENNY_SRC =
  "/assets/illustrations/characters/penny/penny-master-512.webp";

export const metadata: Metadata = {
  title: { absolute: "Beta | NextGenAchiever$" },
  description: BETA_START_COPY.body,
  robots: { index: false, follow: false },
};

export default function BetaStartPage() {
  return (
    <div className="flex min-h-dvh w-full max-w-full flex-col overflow-x-hidden bg-white">
      <OnboardingHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-8 text-center sm:pt-12">
        <Image
          src={PENNY_SRC}
          alt="Penny"
          width={512}
          height={512}
          className="h-auto w-[72px] object-contain min-[721px]:w-[96px]"
          priority
          unoptimized
        />
        <h1 className="mt-4 font-heading text-[30px] font-bold leading-[1.15] text-nga-ink min-[721px]:text-[40px]">
          {BETA_START_COPY.title}
        </h1>
        <BetaStartLink className="mt-6" />
        <p className="mt-6 max-w-md font-sans text-[18px] font-normal leading-relaxed text-[#3a4570]">
          {BETA_START_COPY.body}
        </p>
        <p className="mt-3 max-w-md font-sans text-[18px] font-normal leading-relaxed text-[#3a4570]">
          {BETA_START_COPY.questionsLead}{" "}
          <a
            href={`mailto:${BETA_START_COPY.contactEmail}`}
            className="font-semibold text-nga-primary underline decoration-nga-primary/40 underline-offset-2"
          >
            {BETA_START_COPY.contactEmail}
          </a>
          .
        </p>
        <BetaStartLink className="mt-8" />
      </main>
    </div>
  );
}
