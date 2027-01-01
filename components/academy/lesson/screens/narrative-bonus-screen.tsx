"use client";

import { useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { StoryCreditSlotContext } from "@/components/academy/lesson/academy-lesson-shell";
import { useLessonCash } from "@/components/academy/lesson/lesson-cash";
import { LessonCompletionConfetti } from "@/components/academy/lesson/lesson-completion-confetti";
import { displayCashText } from "@/lib/academy/lessons/payload/cash-placeholder";
import {
  lessonGoldClaimClass,
  lessonNarrativeClass,
  lessonTypeCaptionClass,
} from "@/components/academy/lesson/lesson-shared-styles";
import { LessonPromptParagraphs } from "@/components/academy/lesson/lesson-ui";
import type { NarrativeBonusScreenConfig } from "@/lib/academy/lessons/types";
import { coinWord } from "@/lib/copy/coin-word";
import { splitResolutionCopy } from "@/lib/academy/lessons/resolution-copy";
import {
  celebrateLessonCorrectAnswer,
} from "@/lib/academy/lessons/utils";
import { cn } from "@/lib/utils/cn";
import type { StandardScreenProps } from "./types";

/** Small credit in the lesson footer, just above Next. Not part of the narration block. */
function StoryBeatCredit({ credit }: { credit: string }) {
  const slot = useContext(StoryCreditSlotContext);
  if (!slot) return null;
  return createPortal(
    <p className={cn("pb-1 text-center", lessonTypeCaptionClass)}>{credit}</p>,
    slot,
  );
}

export function NarrativeBonusScreen({
  screen,
  screenIndex,
  flow,
  awardBonusXp,
}: StandardScreenProps<NarrativeBonusScreenConfig> & {
  awardBonusXp?: (amount: number) => void;
}) {
  const { cash } = useLessonCash();
  const [claimed, setClaimed] = useState(false);
  const hasBonus = screen.bonusXp > 0;
  const resolution = screen.resolution === true;
  const narrative = displayCashText(screen.narrative, cash);
  const successMessage = screen.successMessage
    ? displayCashText(screen.successMessage, cash)
    : "";
  const resolutionCopy = resolution ? splitResolutionCopy(narrative) : null;

  useEffect(() => {
    if (!hasBonus && screen.autoReadyWhenNoBonus !== false) {
      flow.markScreenReady(screenIndex);
    }
  }, [flow, hasBonus, screen.autoReadyWhenNoBonus, screenIndex]);

  const claim = () => {
    if (claimed || !hasBonus) return;
    setClaimed(true);
    awardBonusXp?.(screen.bonusXp);
    celebrateLessonCorrectAnswer();
    flow.markScreenReady(screenIndex);
    window.requestAnimationFrame(() => {
      flow.handleNext({ canAdvance: true });
    });
  };

  return (
    <>
      {resolution ? <LessonCompletionConfetti light /> : null}
      {resolutionCopy ? (
        <>
          <h2 className="font-heading text-[1.75rem] font-extrabold leading-tight text-[#031F82]">
            {resolutionCopy.headline}
          </h2>
          {resolutionCopy.paragraphs.length > 0 ? (
            <div className="mt-3 space-y-4">
              {resolutionCopy.paragraphs.map((paragraph) => (
                <p key={paragraph} className={lessonNarrativeClass}>
                  {paragraph}
                </p>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <LessonPromptParagraphs text={narrative} className={lessonNarrativeClass} />
      )}
      {successMessage ? (
        <p className={cn("mt-4", lessonNarrativeClass)}>
          {successMessage}
        </p>
      ) : null}
      {screen.credit ? <StoryBeatCredit credit={screen.credit} /> : null}
      {hasBonus ? (
        <button
          type="button"
          onClick={claim}
          disabled={claimed}
          className={cn(lessonGoldClaimClass, "mt-6 h-touch w-full max-w-md")}
        >
          {claimed
            ? `+${screen.bonusXp} ${coinWord(screen.bonusXp)} Collected!`
            : screen.bonusTapLabel}
        </button>
      ) : null}
    </>
  );
}
