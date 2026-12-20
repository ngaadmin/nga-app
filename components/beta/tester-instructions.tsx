"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { OnboardingHeader } from "@/components/onboarding/onboarding-header";
import {
  TESTER_ACTIONS,
  TESTER_BETA_TERMS_HREF,
  TESTER_BETA_TERMS_LINK,
  TESTER_HELP_EMAIL,
  TESTER_HELP_SENTENCE,
  TESTER_PRIVACY_HREF,
  TESTER_PRIVACY_LINK,
  TESTER_PRIVACY_SENTENCE,
  TESTER_STEP_COUNT,
  testerProgressLabel,
  testerProgressText,
  testerScreen,
  testerStepAnnouncement,
  textOf,
  type TesterStep,
  type TextPart,
  type TryIcon,
} from "@/lib/beta/start-copy";
import { onboardingStartHrefFromHash } from "@/lib/beta/start-link";
import {
  historyStateWithStep,
  readTesterStep,
} from "@/lib/beta/tester-history";
import { AcademyTabIconA, LaunchpadTabIconA, VaultTabIconA } from "@/lib/dashboard/tab-icons-a";
import { StarIconA } from "@/lib/dashboard/progress-icons-a";
import { cn } from "@/lib/utils/cn";

const STEP_INDEXES = [1, 2, 3, 4] as const;

const TRY_ICONS = {
  academy: AcademyTabIconA,
  launchpad: LaunchpadTabIconA,
  vault: VaultTabIconA,
  star: StarIconA,
} as const;

const focusRing =
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#031F82]";

const bodyText =
  "font-sans text-[17px] font-normal leading-normal text-[#1E3A5F] min-[720px]:text-[18px]";

const primaryClass = cn(
  "inline-flex h-[52px] min-h-[52px] flex-1 items-center justify-center rounded-full bg-[#FFA503] px-6 font-heading text-[16px] font-bold text-[#031F82] shadow-[0_6px_16px_-6px_rgb(200_130_2_/_0.55)] min-[720px]:w-[220px] min-[720px]:flex-none",
  focusRing,
);

const helpText =
  "font-sans text-[15px] font-normal leading-normal text-[#4A5A78] min-[720px]:text-[16px]";

const helpLink =
  "font-semibold text-[#031F82] underline decoration-[#031F82]/40 underline-offset-2";

function subscribeToHash(onStoreChange: () => void): () => void {
  window.addEventListener("hashchange", onStoreChange);
  return () => window.removeEventListener("hashchange", onStoreChange);
}

function RichText({ parts }: { parts: readonly TextPart[] }) {
  return parts.map((part, index) => {
    if (!part.strong && !part.highlight) {
      return <span key={index}>{part.text}</span>;
    }
    return (
      <strong
        key={index}
        className={cn(
          "font-semibold",
          part.highlight && "rounded-[4px] bg-[#E8F6FC] px-1",
        )}
      >
        {part.text}
      </strong>
    );
  });
}

function TryIcon({ icon }: { icon: TryIcon }) {
  const Icon = TRY_ICONS[icon];
  return (
    <span
      aria-hidden="true"
      className="grid size-[44px] shrink-0 place-items-center rounded-full bg-[#E8F6FC] text-[#1E3A5F] [--tab-icon-fill:#BDE9FB]"
    >
      <Icon className="size-[26px]" />
    </span>
  );
}

function BackChevron() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="size-5">
      <path
        d="M14.5 6.5 8.5 12l6 5.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Four instruction screens. Screen changes go through history so the browser
 * Back button moves between them. The URL hash is never written: `#email=`
 * stays exactly as the visitor arrived with it.
 */
export function TesterInstructions() {
  const [step, setStep] = useState<TesterStep>(1);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => "",
  );
  const startHref = onboardingStartHrefFromHash(hash);
  const screen = testerScreen(step);

  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const next = readTesterStep(event.state);
      if (next) setStep(next);
    };
    window.addEventListener("popstate", onPop);
    const existing = readTesterStep(window.history.state);
    if (existing) {
      setStep(existing);
    } else {
      window.history.replaceState(historyStateWithStep(window.history.state, 1), "");
    }
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    const main = mainRef.current;
    if (main && typeof main.scrollTo === "function") {
      try {
        main.scrollTo({ top: 0 });
      } catch {
        main.scrollTop = 0;
      }
    }
  }, [step]);

  function goTo(next: TesterStep) {
    window.history.pushState(historyStateWithStep(window.history.state, next), "");
    setStep(next);
  }

  function goBack() {
    window.history.back();
  }

  const helpEmailAt = TESTER_HELP_SENTENCE.indexOf(TESTER_HELP_EMAIL);
  const helpBefore = TESTER_HELP_SENTENCE.slice(0, helpEmailAt);
  const helpAfter = TESTER_HELP_SENTENCE.slice(helpEmailAt + TESTER_HELP_EMAIL.length);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white min-[720px]:h-auto min-[720px]:min-h-dvh min-[720px]:overflow-visible min-[720px]:bg-[#E8F6FC]">
      <OnboardingHeader />
      <div className="flex min-h-0 flex-1 flex-col min-[720px]:items-center min-[720px]:px-6 min-[720px]:py-10">
        <section className="flex min-h-0 w-full flex-1 flex-col bg-white min-[720px]:my-auto min-[720px]:w-full min-[720px]:max-w-[640px] min-[720px]:flex-none min-[720px]:rounded-[24px] min-[720px]:px-10 min-[720px]:pb-8 min-[720px]:pt-9 min-[720px]:shadow-[0_1px_2px_rgb(3_31_130_/_0.04),0_16px_40px_-12px_rgb(3_31_130_/_0.16)]">
          <p className="sr-only" role="status">
            {testerStepAnnouncement(step, screen.heading)}
          </p>
          <main
            ref={mainRef}
            className="min-h-0 flex-1 overflow-y-auto px-6 pt-5 min-[720px]:overflow-visible min-[720px]:px-0 min-[720px]:pt-0"
          >
            <div
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={TESTER_STEP_COUNT}
              aria-valuenow={step}
              aria-label={testerProgressLabel(step)}
            >
              <p aria-hidden="true" className="font-sans text-[14px] font-semibold text-[#031F82]">
                {testerProgressText(step)}
              </p>
              <div aria-hidden="true" className="mt-2 flex gap-1.5">
                {STEP_INDEXES.map((index) => (
                  <span
                    key={index}
                    className={cn(
                      "h-[6px] flex-1 rounded-full",
                      index <= step ? "bg-[#0CC1E0]" : "bg-[#BDE9FB]",
                    )}
                  />
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <Image
                src={screen.pennySrc}
                alt=""
                width={512}
                height={512}
                priority
                unoptimized
                className="h-[64px] w-[64px] shrink-0 object-contain min-[720px]:h-[96px] min-[720px]:w-[96px]"
              />
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="font-heading text-[28px] font-extrabold leading-[1.15] text-[#031F82] outline-none min-[720px]:text-[36px]"
              >
                {screen.heading}
              </h1>
            </div>

            {screen.kind === "paragraphs" ? (
              <div className="mt-5 flex flex-col gap-4">
                {screen.paragraphs.map((paragraph) => (
                  <p key={textOf(paragraph)} className={bodyText}>
                    <RichText parts={paragraph} />
                  </p>
                ))}
              </div>
            ) : null}

            {screen.kind === "steps" ? (
              <ol className="mt-5 flex list-none flex-col gap-4 p-0">
                {screen.steps.map((item) => (
                  <li key={item.number} className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-[32px] shrink-0 place-items-center rounded-full bg-[#031F82] font-heading text-[15px] font-bold text-white"
                    >
                      {item.number}
                    </span>
                    <p className={bodyText}>
                      <RichText parts={item.parts} />
                    </p>
                  </li>
                ))}
              </ol>
            ) : null}

            {screen.kind === "try" ? (
              <div className="mt-5">
                <ul className="flex list-none flex-col gap-4 p-0">
                  {screen.rows.map((row) => (
                    <li key={row.icon} className="flex items-center gap-3">
                      <TryIcon icon={row.icon} />
                      <p className={bodyText}>{row.text}</p>
                    </li>
                  ))}
                </ul>
                <div aria-hidden="true" className="mt-6 h-px bg-[#E3EDF5]" />
                <div className="mt-4 flex flex-col gap-2">
                  <p className={helpText}>
                    {helpBefore}
                    <a href={`mailto:${TESTER_HELP_EMAIL}`} className={helpLink}>
                      {TESTER_HELP_EMAIL}
                    </a>
                    {helpAfter}
                  </p>
                  <p className={helpText}>
                    {TESTER_PRIVACY_SENTENCE}{" "}
                    <span className="whitespace-nowrap">
                      <a
                        href={TESTER_PRIVACY_HREF}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={helpLink}
                      >
                        {TESTER_PRIVACY_LINK}
                      </a>
                      {" · "}
                      <a
                        href={TESTER_BETA_TERMS_HREF}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={helpLink}
                      >
                        {TESTER_BETA_TERMS_LINK}
                      </a>
                    </span>
                  </p>
                </div>
              </div>
            ) : null}
          </main>

          {step < 4 ? (
            <p className="shrink-0 px-6 pb-2 font-sans text-base leading-normal min-[720px]:px-0">
              <a
                href={TESTER_BETA_TERMS_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className={helpLink}
              >
                {TESTER_BETA_TERMS_LINK}
              </a>
            </p>
          ) : null}
          <div className="flex shrink-0 items-center gap-3 px-6 pb-[max(16px,env(safe-area-inset-bottom))] min-[720px]:mt-8 min-[720px]:px-0 min-[720px]:pb-0">
            {step === 1 ? (
              <button
                type="button"
                onClick={() => goTo(4)}
                className={cn(
                  "inline-flex h-[44px] shrink-0 items-center whitespace-nowrap font-heading text-[16px] font-semibold text-[#031F82] underline decoration-[#031F82]/50 underline-offset-2",
                  focusRing,
                )}
              >
                {TESTER_ACTIONS.skip}
              </button>
            ) : (
              <button
                type="button"
                onClick={goBack}
                className={cn(
                  "inline-flex h-[52px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-full px-3 font-heading text-[16px] font-semibold text-[#031F82] hover:bg-[#E8F6FC] active:bg-[#E8F6FC]",
                  focusRing,
                )}
              >
                <BackChevron />
                {TESTER_ACTIONS.back}
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={() => goTo((step + 1) as TesterStep)}
                className={cn(primaryClass, "ml-auto")}
              >
                {TESTER_ACTIONS.next}
              </button>
            ) : (
              <Link href={startHref} className={cn(primaryClass, "ml-auto")}>
                {TESTER_ACTIONS.start}
              </Link>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
