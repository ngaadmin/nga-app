"use client";

import { useState } from "react";
import { presentLightningCard } from "@/lib/academy/lessons/peel-leading-emoji";
import {
  ANSWER_ICON_BY_EMOJI,
  answerIconFileName,
} from "@/lib/academy/lessons/answer-icon-map";
import { academyImageUrl } from "@/lib/academy/media/academy-media";
import { useAcademyMediaBase } from "@/lib/academy/media/academy-media-context";
import { lessonAnswerEmojiClass } from "@/components/academy/lesson/lesson-shared-styles";
import { cn } from "@/lib/utils/cn";

/** Shared glyph for an answer, option, item, or chip emoji. */
export function AnswerEmoji({
  emoji,
  className,
}: {
  emoji?: string;
  className?: string;
}) {
  const glyph = emoji?.trim();
  const mediaBase = useAcademyMediaBase();
  const [failed, setFailed] = useState(false);
  if (!glyph) return null;
  const iconId = ANSWER_ICON_BY_EMOJI[glyph];
  const iconSrc =
    iconId && mediaBase && !failed ? academyImageUrl(answerIconFileName(iconId), mediaBase) : "";
  if (iconSrc) {
    return (
      <span
        className={cn("inline-grid size-10 shrink-0 place-items-center", className)}
        aria-hidden
      >
        {/* Bare answer icon: 36px art inside a 40px space, no outline. */}
        <img
          src={iconSrc}
          alt=""
          width={36}
          height={36}
          className="size-9 object-contain"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }
  return (
    <span
      className={cn(lessonAnswerEmojiClass, "inline-block shrink-0", className)}
      aria-hidden
    >
      {glyph}
    </span>
  );
}

/**
 * One emoji beside the words. A leading emoji in the label is pulled out so it
 * does not inherit the text size. The words stay the same.
 */
export function AnswerEmojiLabel({
  emoji,
  label,
  className,
}: {
  emoji?: string;
  label: string;
  className?: string;
}) {
  const shown = presentLightningCard({ emoji, label });
  if (!shown.emoji) return <>{shown.label}</>;
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <AnswerEmoji emoji={shown.emoji} />
      {shown.label ? <span className="min-w-0">{shown.label}</span> : null}
    </span>
  );
}
