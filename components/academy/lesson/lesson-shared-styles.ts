import { cn } from "@/lib/utils/cn";
import type { SortBucketTone } from "@/lib/academy/lessons/types/shared-blocks";
import { resolveChoiceSelectionVariant } from "@/lib/academy/lessons/choice-evaluation";

/**
 * Shared lesson type scale. Templates use these tokens and do not override
 * size or family. Prompt matches the story beat. Answer and item labels share
 * one Inter size. Buttons share one size and keep it while pressed.
 */
export const lessonTypePromptClass =
  "text-left font-heading text-[20px] font-semibold leading-[1.35] text-[#031F82] whitespace-pre-line";

export const lessonTypeBodyClass =
  "text-left font-heading text-[20px] font-semibold leading-[1.45] text-[#031F82] whitespace-pre-line";

export const lessonTypeAnswerClass =
  "font-sans text-[18px] font-semibold leading-[1.25] text-[#14213D]";

export const lessonTypeItemClass =
  "font-sans text-[18px] font-semibold leading-[1.25] text-[#031F82]";

export const lessonTypeButtonClass =
  "font-heading text-[16px] font-bold leading-none";

export const lessonTypeCaptionClass =
  "font-sans text-[14px] font-medium leading-snug text-[#5A6A99]";

/** Minimum comfortable size for interactive cards, chips, and list rows. */
export const lessonInteractiveTextClass = lessonTypeAnswerClass;

/** Lesson page. Every template sits on white, including sort, match, and the slider. */
export const lessonPageClass = "bg-white";

/** Idle tile, card, option, and drop zone. No outline. */
export const lessonSurfaceClass = "bg-[#F7F8FC]";

/** Selected or hovered surface. No outline. */
export const lessonSurfaceActiveClass = "bg-[#EBEFF9]";

/** Gentle top offset so short screens don't hug the chrome. */
export const lessonScreenContentOffsetClass = "pt-0";

/**
 * Phone lesson Feedback sits under the mute control: 68px from the top and
 * 44px tall. Screens with no picture start their prompt in that band.
 * This inset keeps the prompt below the button, including after the pane scrolls.
 */
export const lessonFeedbackTopClearanceClass = "mt-[4.5rem]";

/** Room under the lesson pane so the last line can scroll clear of Replay and Next. */
export const lessonFeedbackBottomSafeClass = "pb-28";

/**
 * Phone and tablet Feedback sits top-right. Wide lessons move it to the
 * bottom-right. Banners stop short of that button on the right, and on a
 * wide lesson they also keep clear of the bottom corner.
 */
export const lessonFeedbackBannerClearanceClass =
  "max-lg:max-w-[calc(100%-8rem)] lg:mb-16";

/**
 * Side inset for every lesson screen. `--lesson-screen-edge-inset` (20px)
 * stays clear, and `--lesson-screen-ink-outset` holds rings and shadows.
 */
export const lessonScreenInlinePaddingClass = "lesson-screen-inline";

/** Top instructional / prompt copy. Sized for a phone held at arm's length. */
export const lessonPromptClass = lessonTypePromptClass;

/** Short task directive — same scale as prompt. */
export const lessonInstructionClass = lessonTypePromptClass;

/** Bold call-to-action under intro copy. */
export const lessonCtaClass =
  "text-left font-heading text-[20px] font-bold leading-snug text-[#031F82] whitespace-pre-line";

/** Secondary narrative body copy beneath instructions. */
export const lessonNarrativeClass = lessonTypeBodyClass;

/** Small section labels (Round 1 of 3, axis labels). */
export const lessonEyebrowClass =
  "font-heading text-base font-bold text-[#031F82]";

/** Option / answer text inside interactive cards. */
export const lessonOptionTextClass = `text-left ${lessonTypeAnswerClass}`;

/** Labels beneath standalone icon options (tap-reveal, spotlight). */
export const lessonIconLabelClass = `text-center ${lessonTypeItemClass}`;

/** Prompt by default; pass true for short instruction lines only. */
export function lessonIntroClass(emphasizeInstruction = false): string {
  return emphasizeInstruction ? lessonInstructionClass : lessonPromptClass;
}

export function usesNeutralChoiceFeedback(
  choiceFeedback?: "colored" | "neutral-selected",
): boolean {
  return choiceFeedback === "neutral-selected";
}

export function usesNeutralTapFeedback(
  selectionFeedback?: "neutral" | "colored",
): boolean {
  return selectionFeedback !== "colored";
}

export const lessonCircleSizeClass = "size-12";

/**
 * One glyph size for an emoji that belongs to an answer, option, item, or chip.
 * 30px is the size on the updated choice rows (multiple-choice, binary-choice,
 * and the same row on budget-select). Two-column lightning circles were 32px.
 */
export const lessonAnswerEmojiClass = "text-[30px] leading-none";

/** Emoji glyph inside circular lesson options. */
export const lessonIconEmojiClass = lessonAnswerEmojiClass;

/** Inline emoji in sort statement cards, placed items, and step pills. */
export const lessonSortItemEmojiClass = `shrink-0 ${lessonAnswerEmojiClass}`;

/** Monogram fallback when no emoji is provided. */
export const lessonIconMonogramClass =
  "font-heading text-base font-bold uppercase text-[#031F82]";

export const lessonItemChipClass =
  `flex items-center gap-3 border-0 bg-transparent p-0 text-left ${lessonTypeAnswerClass}`;

/** Savings-goal row. Grab cursor and circle-chip border, sized like a sort card. */
export const lessonSavingsGoalChipClass =
  `flex w-full min-h-12 cursor-grab touch-none select-none items-center gap-3 rounded-2xl border-0 bg-[#F7F8FC] px-3 py-1 text-left ${lessonTypeAnswerClass} transition-colors hover:bg-[#EBEFF9] active:cursor-grabbing active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0CC1E0]`;

/** Savings drop well. Tint only — no outline. */
export const lessonSavingsGoalDropClass =
  "flex min-h-24 w-full flex-1 flex-col gap-2 rounded-2xl border-0 p-2.5 transition-colors";

/** Idle fill for the savings drop well. */
export const lessonSavingsGoalDropIdleClass = "bg-[#F7F8FC]";

/** Drag-over fill. A step deeper than the idle tint, still with no border. */
export const lessonSavingsGoalDropActiveClass = "bg-[#EBEFF9]";

export const lessonItemOrbClass =
  "grid size-12 shrink-0 place-items-center rounded-full bg-[#E8F6FC] text-base font-bold text-[#031F82] shadow-[0_4px_10px_rgba(3,31,130,0.08)]";

/** Standard 2-column icon grid for tap / sort pools. */
export const lessonIconGridClass = "mt-3 grid grid-cols-2 gap-4 sm:gap-5";

export const lessonIconOptionStackClass =
  "flex flex-col items-center gap-2.5 text-center";

export const lessonIconTapClass = cn(
  "flex shrink-0 items-center justify-center rounded-full bg-[#E8F6FC] shadow-[0_4px_10px_rgba(3,31,130,0.08)] transition-all active:scale-[0.98]",
  lessonCircleSizeClass,
);

/** Persistent selected state after tap. Tint plus brand ink, never a green fill. */
export const lessonIconTapSelectedClass =
  "bg-[#EAF0FF] text-[#14213D]";

export const lessonSortCircleChipClass = cn(
  "flex shrink-0 cursor-grab items-center justify-center rounded-full border-2 border-[#BDE9FB] bg-white font-heading font-semibold text-[#031F82] shadow-sm transition-all touch-none select-none active:cursor-grabbing active:scale-[0.98]",
  lessonCircleSizeClass,
);

export const lessonSortGridCellClass =
  "flex min-h-[7rem] min-w-0 flex-col items-center justify-start gap-1.5";

export const lessonSortGridChipClass = lessonSortCircleChipClass;

export const lessonSortGridPlaceholderClass = cn(
  "shrink-0 rounded-full border-2 border-transparent bg-[#F7FBFF]/70",
  lessonCircleSizeClass,
);

/** Compact drag pool — same touch target as default (no undersized icons). */
export const lessonSortCompactCircleClass = lessonCircleSizeClass;

export const lessonSortPoolWrapClass =
  "flex flex-wrap justify-center gap-x-4 gap-y-3 sm:gap-x-5 sm:gap-y-4";

export const lessonSortBoardClass = "mt-2 flex min-h-0 flex-1 flex-col gap-2";

export const lessonSortBucketCompactClass = "min-h-[8.5rem]";

/** Statement-sort pool tray — height follows remaining chips so buckets can grow. */
export const lessonSortPoolStaticClass =
  "shrink-0 bg-transparent px-0 py-1";

/** @deprecated Statement-sort pools must not scroll — use lessonSortPoolStaticClass. */
export const lessonSortPoolScrollClass = lessonSortPoolStaticClass;

/** Two-column pool — compact rows so the divider can sit higher. */
export const lessonSortStatementListClass =
  "grid auto-rows-min grid-cols-2 content-start gap-x-4 gap-y-2 [&>*]:min-w-0";

/** Empty grid cell that holds an item's original spot after it is placed. */
export const lessonSortPoolSlotPlaceholderClass = "min-h-12 w-full";

/** Compact emoji inside statement-sort pool/placed cards. */
export const lessonSortStatementEmojiClass = lessonSortItemEmojiClass;

/** Draggable pool chip — full grid cell, large enough for kids to grab. */
export const lessonSortStatementCardClass =
  `flex min-h-12 w-full cursor-grab touch-none select-none items-center justify-start gap-3 rounded-2xl border-0 bg-[#F7F8FC] px-3 py-1 text-left ${lessonTypeAnswerClass} transition-colors hover:bg-[#EBEFF9] active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0CC1E0]`;

/** Horizontal row inside priced sort cards — icon left, text column right. */
export const lessonPricedItemRowClass =
  "flex w-full min-w-0 items-center gap-3";

/** Label + price stack beside the icon in priced sort cards. */
export const lessonPricedItemTextClass =
  "flex min-w-0 flex-1 flex-col items-start justify-center gap-0.5 text-left";

/** Price line under the item name in priced sort cards. */
export const lessonPricedItemPriceClass =
  "font-heading text-base font-extrabold tabular-nums leading-none text-[#0CC1E0]";

/** Draggable priced item card (spent-total bucket-sort) — icon beside text, not stacked. */
export const lessonSpentTotalItemCardClass =
  "flex w-full min-h-[3.25rem] cursor-grab touch-none select-none items-center rounded-2xl border-0 bg-transparent px-3 py-2.5 font-heading text-[18px] font-medium leading-snug text-[#031F82] transition-all active:cursor-grabbing active:scale-[0.99] sm:min-h-[3.5rem]";

/** Read-only spent-total item inside the Spent column. */
export const lessonSpentTotalItemPlacedClass =
  "flex min-h-[3rem] items-center rounded-xl border-0 bg-transparent px-3 py-2 font-heading text-[18px] font-medium leading-snug text-[#031F82] sm:min-h-[3.25rem] sm:py-2.5";

/** Compact read-only card inside a bucket after drop — no nested outline. */
export const lessonSortStatementPlacedClass =
  `flex min-h-12 w-full items-center justify-start gap-3 bg-transparent p-0 text-left ${lessonTypeAnswerClass}`;

export type LessonSortBucketTone = SortBucketTone;

const lessonSortBucketToneSurfaceClass: Record<
  LessonSortBucketTone | "neutral",
  string
> = {
  rush: "bg-[#FFEAF0]",
  think: "bg-[#E3F6F8]",
  want: "bg-[#FFF4DA]",
  need: "bg-[#E0F2FE]",
  short: "bg-[#FFF4DA]",
  long: "bg-[#EAF0FF]",
  neutral: "bg-[#EAF0FF]",
};

const lessonSortBucketToneHeaderClass: Record<
  LessonSortBucketTone | "neutral",
  string
> = {
  rush: "text-[#031F82]",
  think: "text-[#031F82]",
  want: "text-[#031F82]",
  need: "text-[#031F82]",
  short: "text-[#031F82]",
  long: "text-[#031F82]",
  neutral: "text-[#031F82]",
};

const lessonSortBucketDefaultIcon: Record<
  LessonSortBucketTone | "neutral",
  string
> = {
  rush: "⚡",
  think: "🧠",
  want: "✨",
  need: "🛡️",
  short: "⏱️",
  long: "🌱",
  neutral: "📥",
};

/** Infer bucket tone from explicit field or common bucket ids. */
export function resolveSortBucketTone(
  bucketId: string,
  tone?: SortBucketTone,
): LessonSortBucketTone | "neutral" {
  if (tone) return tone;
  const id = bucketId.toLowerCase();
  if (id.includes("rush")) return "rush";
  if (id.includes("think")) return "think";
  if (id === "want" || id.includes("want")) return "want";
  if (id === "need" || id.includes("need")) return "need";
  if (id === "short" || id.includes("short")) return "short";
  if (id === "long" || id.includes("long")) return "long";
  return "neutral";
}

export function lessonSortBucketSurfaceClass(
  bucketId: string,
  tone?: SortBucketTone,
): string {
  const resolved = resolveSortBucketTone(bucketId, tone);
  return lessonSortBucketToneSurfaceClass[resolved];
}

export function lessonSortBucketHeaderClass(
  bucketId: string,
  tone?: SortBucketTone,
): string {
  const resolved = resolveSortBucketTone(bucketId, tone);
  return lessonSortBucketToneHeaderClass[resolved];
}

export function resolveSortBucketIcon(
  bucketId: string,
  tone?: SortBucketTone,
  icon?: string,
): string | undefined {
  if (icon) return icon;
  const resolved = resolveSortBucketTone(bucketId, tone);
  return lessonSortBucketDefaultIcon[resolved];
}

/** Step-order / sequence drag board — vertical pool + numbered slots. */
export const lessonSequenceBoardClass =
  "flex min-h-0 flex-1 flex-col touch-none select-none";

/** Outer shell for steps-row ordering screens — no extra board box. */
export const lessonSequenceShellClass =
  "flex min-h-0 flex-1 flex-col gap-1.5";

/** Shuffled source pool — top section, collapses when empty. */
export const lessonSequencePoolSectionClass =
  "shrink-0 space-y-1.5 overflow-visible";

/** Numbered drop targets — bottom section, shifts up as pool shrinks. */
export const lessonSequenceDestinationSectionClass = "shrink-0 space-y-1.5";

/** @deprecated Two-column grid removed — use vertical pool + destination layout. */
export const lessonSequenceGridClass =
  "flex min-h-0 flex-1 flex-col gap-1.5";

/** @deprecated */
export const lessonSequenceRowClass = "flex w-full min-w-0";

/** Draggable step card — text only, no box around the chip. */
export const lessonSequenceStepCardClass =
  "flex w-full min-h-[2.75rem] cursor-grab touch-none select-none items-center rounded-xl border-0 bg-transparent px-2.5 py-1.5 text-left font-heading text-[18px] font-medium leading-tight text-[#031F82] transition-all active:cursor-grabbing active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0CC1E0]";

/** Empty drop slot — no outline, including while a card is over it. */
export const lessonSequenceSlotClass =
  "relative flex w-full min-h-[2.75rem] flex-1 items-center rounded-xl border-0 bg-transparent px-2.5 py-1.5 transition-colors";

export const lessonSequenceSlotActiveClass = "bg-[#E8F6FC]/70";

export const lessonSequenceSlotErrorClass = "lesson-tile-shake";

export const lessonSequenceSlotLockedClass = "bg-transparent";

export const lessonSequenceSlotFilledClass = "bg-transparent";

/** Placed step inside a slot — text only, matches pool card shape. */
export const lessonSequenceStepPlacedClass =
  "flex h-full w-full items-center rounded-xl px-2.5 py-1.5 text-left font-heading text-sm font-medium leading-tight text-[#031F82]";

/** Rank / step index shown outside cards (left column). */
export const lessonSequenceNumberClass =
  "flex w-8 shrink-0 items-center justify-center font-heading text-base font-semibold text-[#0CC1E0]";

/** Row wrapper: number outside + card/slot flex-1. */
export const lessonSequenceNumberedRowClass =
  "flex w-full min-w-0 items-center gap-2.5";

export const lessonChoiceOrbClass =
  "grid size-12 shrink-0 place-items-center rounded-full border-[3px] border-solid border-transparent bg-[#E8F6FC] font-heading text-lg font-bold text-[#031F82]";

/** Complete selected orb — never stacked with lessonChoiceOrbClass (Tailwind bg/text conflicts). */
export const lessonChoiceOrbSelectedClass =
  "grid size-12 shrink-0 place-items-center rounded-full border-[3px] border-solid border-[#031F82] bg-[#0CC1E0] font-heading text-lg font-bold text-white";

export const lessonChoiceOrbCorrectClass = "";

export const lessonChoiceOrbWrongClass = "lesson-tile-shake";

export const lessonChoiceLayoutClass =
  `flex w-full items-center gap-3 border-0 bg-transparent p-0 text-left ${lessonTypeAnswerClass}`;

export const lessonChoiceLabelClass =
  `min-w-0 flex-1 ${lessonTypeAnswerClass}`;

export const lessonChoiceBaseClass = cn(
  lessonChoiceLayoutClass,
  "cursor-pointer",
);

/** @deprecated Use lessonChoiceBaseClass + lessonChoiceStateClass helpers. */
export const lessonChoiceClass = lessonChoiceBaseClass;

export type LessonChoiceVariant = "neutral" | "correct" | "wrong";

/** Darker inset fill — persists while selected. Correct/wrong use border + icon. */
const lessonChoiceSelectedVariantClass: Record<LessonChoiceVariant, string> = {
  neutral: "",
  correct: "",
  wrong: "",
};

export const lessonChoiceLockedCorrectClass =
  "pointer-events-none cursor-default";

/** Resolve pill/radio variant: only the chosen option gets correct/wrong color. */
export function resolveChoiceVariant(
  isChosen: boolean,
  isCorrect: boolean,
  useNeutralFeedback = false,
): LessonChoiceVariant {
  return resolveChoiceSelectionVariant({
    isSelected: isChosen,
    isCorrect,
    useNeutralFeedback,
  });
}

export function lessonChoiceStateClass(
  isSelected: boolean,
  variant: LessonChoiceVariant = "neutral",
): string {
  if (!isSelected) return "";
  return lessonChoiceSelectedVariantClass[variant];
}

export function cnLessonChoice(
  isSelected: boolean,
  variant: LessonChoiceVariant = "neutral",
  className?: string,
): string {
  return cn(
    lessonChoiceBaseClass,
    lessonChoiceStateClass(isSelected, variant),
    className,
  );
}

/** Uniform-height drag/sort row — no square outline around the chip. */
export const lessonSortRowClass =
  "flex min-h-[3rem] w-full cursor-grab touch-none select-none items-center justify-center rounded-full border-0 bg-transparent px-4 py-2.5 text-center font-heading text-[18px] font-medium leading-snug text-[#031F82] transition-all active:cursor-grabbing active:scale-[0.995] sm:min-h-[3.25rem]";

/** Rank-order card: drag handle on the left, then the choice. No item icon. */
export const lessonRankOrderCardClass =
  `grid w-full min-w-0 grid-cols-[1.25rem_minmax(0,1fr)] cursor-grab touch-none select-none items-center gap-2.5 rounded-2xl border-0 bg-[#F7F8FC] px-3.5 py-2 ${lessonTypeAnswerClass} hover:bg-[#EBEFF9] active:cursor-grabbing`;

export const lessonRankOrderNumberClass = lessonSequenceNumberClass;

/** Compact pill pool chip (word-drop, drag pools). */
export const lessonSortPoolChipClass =
  `inline-flex min-h-11 cursor-grab touch-none select-none items-center justify-center rounded-full border-0 bg-[#F7F8FC] px-3.5 py-2 ${lessonTypeAnswerClass} hover:bg-[#EBEFF9] active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#031F82]`;

/** @deprecated Prefer lessonSortRowClass for full-width sort lists. */
export const lessonSortChipClass = lessonSortRowClass;

export const lessonSortBucketClass =
  "min-h-[7rem] rounded-3xl border-0 bg-transparent p-3 transition-colors sm:min-h-[8rem]";

export const lessonSortBucketActiveClass = "bg-[#EBEFF9]";

export const lessonSortBucketErrorClass = "lesson-tile-shake";

export const lessonSortBucketSuccessClass = "bg-transparent";

export const lessonGoldClaimClass =
  "mx-auto flex w-1/2 items-center justify-center rounded-2xl border-0 bg-[#FFA503] px-2 py-3 text-center font-heading text-[15px] font-extrabold text-white shadow-[0_5px_0_#C88202] transition-all active:translate-y-0.5 active:shadow-none disabled:opacity-60";

/** Screen 8 completion shell — centred celebration column. */
export const lessonCompletionShellClass =
  "flex min-h-0 w-full flex-1 flex-col items-center justify-start gap-2 px-2 pt-1 text-center";

export const lessonCompletionHeaderClass =
  "font-heading text-xl font-bold text-[#031F82]";

export const lessonCompletionEyebrowClass =
  "font-sans text-[15px] font-normal text-[#031F82]";

export const lessonCompletionSkillLineClass =
  "max-w-[18rem] font-heading text-xl font-bold leading-snug text-[#031F82]";

export const lessonCompletionRewardsCardClass =
  "mt-2 w-full max-w-xs bg-transparent px-0 py-0 shadow-none";

export const lessonCompletionHeroMedalClass =
  "max-h-[11rem] w-full max-w-[11rem] sm:max-h-[14rem] sm:max-w-[14rem]";

export const lessonHoldButtonClass =
  `relative min-w-[148px] h-12 select-none overflow-hidden rounded-full border-0 bg-[#0CC1E0] px-6 text-center ${lessonTypeButtonClass} text-white shadow-[0_5px_0_#099FB8] disabled:cursor-not-allowed disabled:opacity-40`;

/** Done stays bright: the frozen button is the win, not a disabled control. */
export const lessonHoldButtonCompleteClass =
  "bg-[#0CC1E0] text-white";

export const LESSON_CASH_IN_LABEL = "Bank My Coins";

/** Shown only when the coin save did not land. */
export const LESSON_CASH_IN_RETRY_LABEL = "Couldn't save your coins. Try again.";

const LESSON_PRIMARY_ACTION_CLASS =
  `flex h-12 w-full items-center justify-center rounded-full border-0 bg-[#031F82] text-center ${lessonTypeButtonClass} text-white shadow-[0_4px_0_#FFB822] active:text-[16px] disabled:cursor-default disabled:bg-[#DCE3F5] disabled:text-[#8C98B8] disabled:shadow-none`;

export const lessonNextButtonClass = LESSON_PRIMARY_ACTION_CLASS;

/** In-lesson Continue. Small navy pill, never full width. */
export const lessonContinueButtonClass =
  `mx-auto flex h-12 w-auto min-w-[148px] items-center justify-center rounded-full border-0 bg-[#031F82] px-8 text-center ${lessonTypeButtonClass} text-white shadow-[0_4px_0_#FFB822] active:text-[16px] disabled:cursor-default disabled:bg-[#DCE3F5] disabled:text-[#8C98B8] disabled:shadow-none`;

/** Approved slider and sort screens: a 200×48 cyan pill that fades until the answer is in. */
export const lessonCyanNextButtonClass =
  `mx-auto flex h-12 w-[200px] items-center justify-center rounded-3xl border-0 bg-[#0CC1E0] text-center ${lessonTypeButtonClass} text-white shadow-[0_5px_0_#099FB8] active:text-[16px] disabled:cursor-default disabled:opacity-40 disabled:shadow-none`;

/** Rank-order submit matches the pinned Next control in the lesson footer. */
export const lessonSubmitAnswerClass =
  `mx-auto mt-2.5 flex h-12 w-1/2 items-center justify-center rounded-2xl border-0 bg-[#031F82] px-3 text-center ${lessonTypeButtonClass} text-white active:text-[16px]`;

// ─── Layout surfaces ─────────────────────────────────────────────────────────

export const lessonCardClass =
  "rounded-2xl border-0 bg-white p-3 shadow-md";

export const lessonGameBoardClass = "mt-2 space-y-2";

export const lessonScreenFillClass = "flex h-full min-h-full flex-1 flex-col";

export const lessonGameAreaClass = "mt-1 flex min-h-0 flex-1 flex-col";

export const lessonChoiceStackClass = "mt-1 flex flex-col gap-2";

export const lessonTwoColumnGridClass = "grid grid-cols-2 gap-2.5";

// ─── Column labels & section headers ─────────────────────────────────────────

export const lessonColumnLabelClass =
  "font-heading text-base font-bold text-[#031F82]";

export const lessonColumnLabelInkClass =
  "font-heading text-base font-bold text-[#031F82]";

export const lessonColumnLabelSuccessClass =
  "font-heading text-base font-semibold uppercase tracking-wide text-[#031F82]";

export const lessonColumnLabelMutedClass =
  "font-heading text-base font-semibold uppercase tracking-wide text-[#1E3A5F]/50";

// ─── Feedback banners ────────────────────────────────────────────────────────

export const lessonSuccessMessageClass =
  "mt-2 flex shrink-0 items-start gap-2.5 px-0 py-1 font-sans text-[15px] font-medium leading-relaxed text-[#031F82]";

export const lessonErrorBannerClass =
  "mt-2 flex shrink-0 items-start gap-2.5 px-0 py-1 font-sans text-[15px] font-medium text-[#031F82]";

export const lessonInlineErrorClass =
  "mt-2 flex items-start gap-2.5 font-sans text-[15px] font-medium text-[#031F82]";

export const lessonGameHintClass =
  "text-center font-sans text-base font-medium text-[#1E3A5F]/80";

// ─── Match / link rows ───────────────────────────────────────────────────────

/** Incorrect icon-chip selection shakes. No red border or fill. */
export const lessonWrongSelectionChipClass = "lesson-tile-shake";

/** Neutral bucket surface for statement-sort (no rush/think red/green tints). */
export const lessonSortBucketNeutralSurfaceClass = "bg-[#F7F8FC]";

/** Destination bucket well — tint only, never a box around the drop zone. */
export const lessonSortBucketWellClass =
  "min-h-[9.5rem] rounded-2xl px-2 py-2";

/** Two equal destination columns — long labels wrap inside, never stretch the grid. */
export const lessonSortBucketRowClass =
  "grid min-h-0 min-w-0 flex-1 grid-cols-2 items-stretch gap-4 [&>*]:min-h-0 [&>*]:min-w-0";

/** Soft drop column / well — fill + label, no outer box. */
export const lessonDropWellClass =
  "rounded-2xl border-0 bg-transparent transition-colors";

export const lessonMatchColumnHeaderGridClass =
  "grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-x-2 gap-y-1 px-0.5";

export const lessonMatchConnectorSpacerClass = "w-4 shrink-0";

// ─── Reveal buckets & placeholders ───────────────────────────────────────────

export const lessonRevealBucketClass =
  "min-h-[9rem] min-w-0 rounded-2xl bg-[#DCEFF9] px-3 py-3 ring-1 ring-black/[0.06] transition-colors";

/**
 * Same box on every screen. Height tracks the viewport so a 375×667 phone
 * keeps the choices on screen, and a short Chromebook does not grow a poster.
 */
export const LESSON_ILLUSTRATION_MAX_HEIGHT_CLASS =
  "h-[clamp(8rem,_26vh,_13rem)]";

/** Shared layout for top-of-screen lesson media. Transparent; the avatar is the picture. */
export const lessonIllustrationMediaFrameClass = cn(
  "relative mx-auto mb-1 w-[clamp(12rem,_86vw,_18rem)] max-w-full shrink-0 bg-transparent",
  LESSON_ILLUSTRATION_MAX_HEIGHT_CLASS,
);

/** Modest scene slot below lesson chrome. */
export const lessonIllustrationSlotClass = cn(
  lessonIllustrationMediaFrameClass,
  "grid place-items-center text-center font-heading text-[13px] font-semibold text-[#031F82]",
);

/** Registry image — contained inside the 96px lab slot. */
export const lessonIllustrationImageClass = cn(
  lessonIllustrationMediaFrameClass,
  "block object-contain object-center",
);

/** @deprecated Use `lessonIllustrationImageClass` — wrapper removed; kept for imports. */
export const lessonIllustrationImageSlotClass = lessonIllustrationImageClass;

export const lessonIllustrationEmojiClass = "text-2xl leading-none sm:text-[1.75rem]";

export const lessonIllustrationLabelClass =
  "mt-0.5 max-w-full font-heading text-base font-medium text-[#1E3A5F]/70";

export const lessonImagePlaceholderClass =
  "flex w-full min-w-0 max-w-full min-h-[5rem] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#BDE9FB] bg-[#F7FBFF] px-4 py-3 text-center";

export const lessonImagePlaceholderCompactClass =
  "flex aspect-square w-full min-w-0 max-w-full min-h-[5rem] max-w-[8rem] flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#BDE9FB] bg-[#F7FBFF] px-3 py-2 text-center";

/** Inline media inside games (drag targets, scene blocks). */
export const lessonInlineMediaShellClass =
  "relative w-full min-w-0 max-w-full shrink-0";

export const lessonInlineMediaImageClass =
  "block h-auto max-h-[220px] w-full max-w-full min-h-[3rem] object-contain object-center";

// ─── Spent-total bar (L3 drag-and-drop) ──────────────────────────────────────

export const lessonSpentTotalBarClass = "py-2 text-center";

export const lessonSpentTotalBarCompleteClass = "py-2 text-center";

export const lessonSpentTotalCaptionClass =
  "text-xs font-medium uppercase tracking-wider text-[#1E3A5F]";

export const lessonSpentTotalAmountClass =
  "font-heading text-[22px] font-extrabold tabular-nums text-[#031F82]";

export const lessonSpentTotalLabelClass =
  "font-heading text-sm font-semibold tabular-nums text-white";

export const lessonSpentTotalLabelCompleteClass =
  "font-heading text-sm font-semibold tabular-nums text-[#031F82]";

// ─── Word-drop blank slots ───────────────────────────────────────────────────

export const lessonBlankSlotClass =
  `inline-flex min-h-11 min-w-[7.5rem] items-center justify-center align-middle mx-[4px] border-0 border-b-[3px] border-[#0CC1E0] bg-transparent px-2 ${lessonTypePromptClass}`;

export const lessonBlankSlotFilledClass =
  `inline-flex min-h-11 min-w-[7.5rem] items-center justify-center align-middle mx-[4px] border-0 border-b-[3px] border-[#0CC1E0] bg-transparent px-2 ${lessonTypePromptClass}`;

export const lessonRangeSliderClass = "lesson-range-slider w-full cursor-pointer";

