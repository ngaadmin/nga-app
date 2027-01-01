"use client";

import { useAcademyMediaSrc } from "@/lib/academy/media/academy-media-context";
import { reportAcademyMediaFailed } from "@/lib/academy/media/media-failure-client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LessonCloseCoinCounter } from "@/components/academy/lesson/lesson-close-coin-counter";
import { LessonSkillMedal } from "@/components/academy/lesson/lesson-skill-medal";
import { LessonMedalClosure } from "@/components/academy/lesson/lesson-medal-closure";
import {
  isMedalClosureLesson,
  medalClosurePreviewEnabled,
} from "@/lib/academy/lessons/medal-closure/medal-closure-gate";
import { LessonCompletionConfetti } from "@/components/academy/lesson/lesson-completion-confetti";
import { LessonCompletionRewardsCard } from "@/components/academy/lesson/lesson-completion-rewards-card";
import { LessonDailyStreakLockIn } from "@/components/academy/lesson/lesson-daily-streak-lock-in";
import { GuestModeSaveModal } from "@/components/dashboard/guest-mode-save-modal";
import {
  LESSON_CASH_IN_LABEL,
  LESSON_CASH_IN_RETRY_LABEL,
  lessonTypeButtonClass,
  lessonTypeCaptionClass,
} from "@/components/academy/lesson/lesson-shared-styles";
import type { LessonCashInOutcome } from "@/lib/academy/lessons/lesson-coin-commit";
import {
  getIllustrationPath,
  isIllustrationId,
} from "@/lib/academy/illustrations/illustration-registry";
import type { MedalIllustrationId } from "@/lib/academy/illustrations/medal-registry";
import {
  flyLessonTotalToCoinCounter,
  lessonMotionEnabled,
} from "@/lib/academy/lessons/coin-counter-flight";
import {
  moduleCloserGoldSkillLine,
  presentedCompletionMedals,
} from "@/lib/academy/lessons/completion-screen";
import type { SkillTrophyTier } from "@/lib/dashboard/skill-trophies";
import { isModuleCloserLessonNumber } from "@/lib/dashboard/academy-state";
import {
  dismissGuestSaveBanner,
  guestSaveBannerForCelebration,
  isGuestSaveBadgeTier,
  type GuestSaveBannerMoment,
} from "@/lib/onboarding/guest-save-prompt";
import { DASHBOARD_ACADEMY_PATH } from "@/lib/onboarding/guest-session";
import { getSkillRegistryRecord } from "@/lib/skills/skills-registry";
import { LAYER_CLASS } from "@/lib/ui/layers";
import { cn } from "@/lib/utils/cn";
import {
  dailyStreakLockInLearnerKey,
  markDailyStreakLockInSeen,
  readDailyStreakLockInDayCount,
  shouldShowDailyStreakLockIn,
} from "@/lib/academy/lessons/daily-streak-lock-in";

type CelebrationStep = "congrats" | "tally" | "medal" | "streak";

function celebratingPortrait(name?: string, src?: string): { src: string; alt: string } {
  const trimmed = name?.trim();
  const id = trimmed ? `${trimmed.toLowerCase()}-celebrating` : "";
  if (src && trimmed) return { src, alt: `${trimmed} celebrating` };
  if (id && isIllustrationId(id)) {
    return {
      src: getIllustrationPath(id),
      alt: `${trimmed} celebrating`,
    };
  }
  return {
    src: getIllustrationPath("lars-celebrating"),
    alt: "Lars celebrating",
  };
}

const GOLD_BUTTON_CLASS =
  `flex h-12 w-full items-center justify-center rounded-full border-0 bg-[#FFA503] px-4 text-center ${lessonTypeButtonClass} text-[#031F82] shadow-[0_5px_0_#C88202] transition-opacity duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#031F82] active:translate-y-[3px] active:text-[16px] active:shadow-[0_2px_0_#C88202] disabled:translate-y-0 disabled:cursor-default disabled:opacity-40 disabled:shadow-none`;

type LessonCompletionPaneProps = {
  xpReward: number;
  perfectStreakBonus: number;
  perfectStreak: boolean;
  bonusCoins?: number;
  bonusRuns?: number;
  achievementSkillId: string;
  lessonNumber?: number;
  moduleNumber?: number;
  lessonTitle?: string;
  skillMedalTier: Extract<
    SkillTrophyTier,
    "unlocked" | "bronze" | "silver" | "gold"
  > | null;
  medalId?: MedalIllustrationId;
  /** `-app` file named on the sheet. The medal id stays without that suffix. */
  medalSrc?: string;
  /** Show `medalId` as authored. Lesson-number medal rules do not replace it. */
  authoredMedal?: boolean;
  /** `MEDAL: none`. Do not fill in a lesson-number medal. */
  suppressMedal?: boolean;
  /** Sheet skill name. Wins over the registry label. */
  skillName?: string;
  /** Cohort lead from Lesson-Details. Their celebrating pose replaces the default portrait. */
  leadCharacter?: string;
  /** The lead's celebrating pose for this cohort. Wins over the name lookup. */
  portraitSrc?: string;
  skillLearnedLabel?: string;
  onCashIn: () =>
    | void
    | LessonCashInOutcome
    | Promise<void | LessonCashInOutcome | undefined>;
  onContinue: () => void;
  cashInDisabled?: boolean;
  /** Balance already saved. The close screen draws its own counter. */
  spendableXp?: number;
};

function resolveSkillName(
  skillSlug: string,
  skillLearnedLabel?: string,
): string | undefined {
  const fromRegistry = getSkillRegistryRecord(skillSlug)?.skillName?.trim();
  if (fromRegistry) return fromRegistry;

  const stripped = skillLearnedLabel
    ?.replace(/^skill\s+(unlocked|learned)\s*:?\s*/i, "")
    .trim();
  return stripped || undefined;
}

function medalTierLabel(
  medalId: MedalIllustrationId,
  skillMedalTier: LessonCompletionPaneProps["skillMedalTier"],
): string {
  if (medalId.endsWith("-gold") || skillMedalTier === "gold") return "Gold medal";
  if (medalId.endsWith("-silver") || skillMedalTier === "silver") return "Silver medal";
  if (medalId.endsWith("-bronze") || skillMedalTier === "bronze") return "Bronze medal";
  return "Skill medal";
}

function medalTierColor(label: string): string {
  if (label.startsWith("Gold")) return "#C8960A";
  if (label.startsWith("Silver")) return "#6B7C99";
  if (label.startsWith("Bronze")) return "#B87333";
  return "#5A6A99";
}

export function LessonCompletionPane({
  xpReward,
  perfectStreakBonus,
  perfectStreak,
  bonusCoins = 0,
  bonusRuns = 0,
  achievementSkillId,
  lessonNumber,
  moduleNumber,
  lessonTitle,
  skillMedalTier,
  medalId,
  medalSrc,
  authoredMedal = false,
  suppressMedal = false,
  skillName: skillNameOverride,
  leadCharacter,
  portraitSrc: portraitOverride,
  skillLearnedLabel,
  onCashIn,
  onContinue,
  cashInDisabled = false,
  spendableXp = 0,
}: LessonCompletionPaneProps) {
  const router = useRouter();
  const [step, setStep] = useState<CelebrationStep>("congrats");
  const [readyToCashIn, setReadyToCashIn] = useState(false);
  const [cashingIn, setCashingIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [flying, setFlying] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);
  const [cashedIn, setCashedIn] = useState(false);
  const [moment, setMoment] = useState<GuestSaveBannerMoment | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [showDailyStreak, setShowDailyStreak] = useState(false);
  const [dayStreakCount, setDayStreakCount] = useState(0);
  const flyingRef = useRef(false);
  const flewRef = useRef(false);
  const savingRef = useRef(false);
  const totalRef = useRef<HTMLParagraphElement>(null);

  const claimId = `lesson:${moduleNumber ?? 0}:${lessonNumber ?? 0}`;
  const isModuleCloser =
    typeof lessonNumber === "number" && isModuleCloserLessonNumber(lessonNumber);

  useEffect(() => {
    router.prefetch(DASHBOARD_ACADEMY_PATH);
  }, [router]);

  useEffect(() => {
    if (lessonMotionEnabled()) setConfetti(true);
  }, []);

  useEffect(() => {
    setMoment(
      guestSaveBannerForCelebration({
        claimId,
        isNewBadge: isGuestSaveBadgeTier(skillMedalTier),
        isModuleOrLevelFinish: isModuleCloser,
        moduleNumber,
        lessonNumber,
      }),
    );
  }, [claimId, isModuleCloser, lessonNumber, moduleNumber, skillMedalTier]);

  useEffect(() => {
    if (cashedIn && moment) setSaveOpen(true);
  }, [cashedIn, moment]);

  const skill = getSkillRegistryRecord(achievementSkillId);
  const medals = presentedCompletionMedals({
    lessonNumber,
    moduleNumber,
    skillNumber: skill?.skillNumber,
    skillMedalTier,
    medalId,
    authoredMedal,
    suppressMedal,
  });
  const skillName =
    skillNameOverride?.trim() ||
    resolveSkillName(achievementSkillId, skillLearnedLabel);
  const closerLine = isModuleCloser
    ? moduleCloserGoldSkillLine(moduleNumber ?? 1)
    : null;
  const localPortrait = celebratingPortrait(leadCharacter, portraitOverride);
  const portraitSrc = useAcademyMediaSrc(localPortrait.src);
  const portrait = { ...localPortrait, src: portraitSrc };
  const medalList = medals.map((medal) => medal.medalId).join(" ");
  const medalClosure =
    medalClosurePreviewEnabled() && isMedalClosureLesson(lessonNumber);
  const hasMedal = medals.length > 0 || medalClosure;
  const title = lessonTitle?.trim();
  const tierLabel = medals[0]
    ? medalTierLabel(medals[0].medalId, skillMedalTier)
    : null;
  const medalSubtitle = closerLine
    ? closerLine.text
    : skillName
      ? `Skill unlocked: ${skillName}`
      : "Skill unlocked";

  const runAfterFlight = (action: () => void) => {
    if (flyingRef.current) return;
    const node = totalRef.current;
    if (!node || flewRef.current || !lessonMotionEnabled()) {
      action();
      return;
    }
    flyingRef.current = true;
    flewRef.current = true;
    setFlying(true);
    flyLessonTotalToCoinCounter(
      node,
      node.dataset.rewardLabel || node.textContent || "",
      () => {
        flyingRef.current = false;
        setFlying(false);
        action();
      },
    );
  };

  const finishCashIn = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveFailed(false);
    try {
      const result = await onCashIn();
      if (result && result.ok === false) {
        setSaveFailed(true);
        return;
      }
      const learnerKey = dailyStreakLockInLearnerKey();
      const showStreak = shouldShowDailyStreakLockIn({ learnerKey });
      setShowDailyStreak(showStreak);
      setDayStreakCount(readDailyStreakLockInDayCount());
      setCashedIn(true);
      setCashingIn(true);
      if (hasMedal) setStep("medal");
    } catch {
      setSaveFailed(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const leaveCloseScreens = () => {
    if (showDailyStreak && step !== "streak") {
      markDailyStreakLockInSeen({
        learnerKey: dailyStreakLockInLearnerKey(),
      });
      setStep("streak");
      return;
    }
    onContinue();
  };

  const handleCashIn = () => {
    if (
      savingRef.current ||
      cashingIn ||
      cashInDisabled ||
      flyingRef.current ||
      !readyToCashIn
    ) {
      return;
    }
    setSaveFailed(false);
    runAfterFlight(() => {
      void finishCashIn();
    });
  };

  const closeSavePrompt = () => {
    dismissGuestSaveBanner(claimId);
    setSaveOpen(false);
    setMoment(null);
  };

  const continueLabel = "Continue";
  const tallyButtonLabel = cashingIn && !hasMedal ? continueLabel : LESSON_CASH_IN_LABEL;
  const tallyBusy = flying || saving || (!cashingIn && (cashInDisabled || !readyToCashIn));

  return (
    <div
      className={cn(
        "relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden",
        step === "streak"
          ? "bg-white"
          : "bg-[linear-gradient(180deg,#EEF7FD_0%,#FFFFFF_60%)]",
      )}
      data-lesson-close-screen=""
      data-celebration-step={step}
      data-cash-in-celebration={cashingIn ? "open" : undefined}
      data-cash-in-ready={readyToCashIn ? "true" : "false"}
      {...(medalList ? { "data-completion-medals": medalList } : {})}
    >
      {step === "congrats" && confetti ? <LessonCompletionConfetti /> : null}

      <div className={cn("absolute left-5 top-3", LAYER_CLASS.chrome)}>
        <LessonCloseCoinCounter balance={spendableXp} />
      </div>

      {step === "congrats" ? (
        <div className="flex min-h-0 flex-1 flex-col items-center px-6 pb-0 pt-[60px]">
          <div className="mt-auto flex w-full flex-col items-center">
            {portraitFailed ? (
              <span
                className="flex h-[120px] w-[120px] items-center justify-center rounded-2xl border-2 border-dashed border-[#B9C7EA] bg-[#F4F7FF]"
                data-testid="academy-media-placeholder"
                aria-hidden
              >
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#8FA3D6" strokeWidth="1.6">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <circle cx="9" cy="10" r="1.6" />
                  <path d="M4 17l5-5 4 4 3-3 4 4" />
                </svg>
              </span>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={portrait.src}
                alt={portrait.alt}
                className="h-[min(340px,42vh)] w-auto object-contain drop-shadow-[0_14px_18px_rgba(3,31,130,.10)]"
                loading="eager"
                fetchPriority="high"
                decoding="async"
                onError={() => {
                  setPortraitFailed(true);
                  reportAcademyMediaFailed(portrait.src, "image");
                }}
              />
            )}
            <h2 className="lesson-close-intro mt-[22px] text-center font-heading text-[40px] font-extrabold leading-[46px] tracking-[-0.3px] text-[#031F82]">
              You did it!
            </h2>
            <p className={cn("lesson-close-intro mt-2.5 text-center", lessonTypeCaptionClass)}>
              {title ? (
                <>
                  Lesson complete - <b className="font-semibold text-[#031F82]">{title}</b>
                </>
              ) : (
                "Lesson complete"
              )}
            </p>
          </div>
          <div className="min-h-0 flex-[0.55]" />
        </div>
      ) : null}

      {step === "tally" ? (
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 pb-2 pt-[124px] transition-opacity duration-200",
            flying && "opacity-40",
          )}
        >
          <h2 className="text-center font-heading text-[30px] font-extrabold leading-9 tracking-[-0.3px] text-[#031F82]">
            Great work!
          </h2>
          <p className={cn("mt-1.5 text-center", lessonTypeCaptionClass)}>
            Here&apos;s what you earned this lesson
          </p>
          <LessonCompletionRewardsCard
            ref={totalRef}
            className="mt-[30px] min-h-0 w-full flex-1"
            xpReward={xpReward}
            perfectStreakBonus={perfectStreakBonus}
            perfectStreak={perfectStreak}
            bonusCoins={bonusCoins}
            bonusRuns={bonusRuns}
            animate
            concealed={flying}
            cashedIn={cashedIn}
            pop={readyToCashIn && !cashedIn && !flying}
            onSettled={() => {
              setReadyToCashIn(true);
            }}
          />
        </div>
      ) : null}

      {step === "medal" && medalClosure && (lessonNumber === 7 || lessonNumber === 8 || lessonNumber === 9) ? (
        <div className="flex min-h-0 flex-1 flex-col items-center overflow-hidden px-0 pb-0 pt-10">
          <LessonMedalClosure lessonNumber={lessonNumber} moduleNumber={moduleNumber ?? 1} />
        </div>
      ) : null}

      {step === "medal" && !medalClosure && medals[0] ? (
        <div className="flex min-h-0 flex-1 flex-col items-center px-6 pb-0 pt-[60px]">
          <div className="relative mt-auto grid h-[min(330px,42vh)] w-full max-w-[342px] place-items-center">
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 size-[min(360px,88vw)] -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                background:
                  "radial-gradient(circle,rgba(255,184,34,.34) 0%,rgba(255,196,80,.18) 38%,rgba(255,214,130,.06) 60%,rgba(255,214,130,0) 72%)",
              }}
              aria-hidden
            />
            <LessonSkillMedal
              className="relative"
              skillSlug={medals[0].skillSlug ?? achievementSkillId}
              medalId={medals[0].medalId}
              src={medalId === medals[0].medalId ? medalSrc : undefined}
              skillName={skillName}
              size="celebration"
            />
          </div>
          {tierLabel && !medalClosure ? (
            <p
              className="mt-[22px] text-center font-sans text-[14px] font-semibold uppercase tracking-[1.4px]"
              style={{ color: medalTierColor(tierLabel) }}
            >
              {tierLabel}
            </p>
          ) : null}
          {medalClosure ? null : (
          <h2 className="mt-1.5 text-center font-heading text-[34px] font-extrabold leading-10 tracking-[-0.3px] text-[#031F82]">
            Medal earned!
          </h2>
          )}
          {medalClosure ? null : (
          <p className={cn("mt-3 text-center", lessonTypeCaptionClass)}>
            {closerLine ? (
              medalSubtitle
            ) : skillName ? (
              <>
                Skill unlocked: <b className="font-semibold text-[#031F82]">{skillName}</b>
              </>
            ) : (
              medalSubtitle
            )}
          </p>
          )}
          <div className="min-h-0 flex-[0.5]" />
        </div>
      ) : null}

      {step === "streak" ? (
        <LessonDailyStreakLockIn dayStreak={dayStreakCount} />
      ) : null}

      <div className="shrink-0 px-6 pb-7 pt-4">
        {saveFailed ? (
          <p
            role="status"
            data-cash-in-error=""
            className={cn("mb-2 text-center", lessonTypeCaptionClass)}
          >
            {LESSON_CASH_IN_RETRY_LABEL}
          </p>
        ) : null}
        {saveFailed ? (
          <button
            type="button"
            onClick={() => router.push(DASHBOARD_ACADEMY_PATH)}
            className={`${GOLD_BUTTON_CLASS} mb-2`}
          >
            Back to map
          </button>
        ) : null}
        {step === "congrats" ? (
          <button
            type="button"
            onClick={() => setStep("tally")}
            className={GOLD_BUTTON_CLASS}
          >
            {continueLabel}
          </button>
        ) : null}
        {step === "tally" ? (
          <button
            type="button"
            onClick={cashingIn && !hasMedal ? leaveCloseScreens : handleCashIn}
            disabled={cashingIn && !hasMedal ? false : tallyBusy}
            className={GOLD_BUTTON_CLASS}
          >
            {tallyButtonLabel}
          </button>
        ) : null}
        {step === "medal" ? (
          <button
            type="button"
            onClick={leaveCloseScreens}
            className={GOLD_BUTTON_CLASS}
          >
            {continueLabel}
          </button>
        ) : null}
        {step === "streak" ? (
          <button
            type="button"
            onClick={onContinue}
            className={GOLD_BUTTON_CLASS}
          >
            {continueLabel}
          </button>
        ) : null}
      </div>

      <GuestModeSaveModal isOpen={saveOpen} onClose={closeSavePrompt} />
    </div>
  );
}
