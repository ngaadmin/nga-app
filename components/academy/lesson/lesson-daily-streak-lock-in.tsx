"use client";

import { useEffect, useState } from "react";
import { FlameIcon } from "@/lib/dashboard/icons";
import {
  DAILY_STREAK_LOCK_IN_COPY,
  DAILY_STREAK_LOCK_IN_COUNTER_BOX,
  DAILY_STREAK_LOCK_IN_ILLUSTRATION_HEIGHT,
  DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC,
  DAILY_STREAK_LOCK_IN_ILLUSTRATION_WIDTH,
  dailyStreakLockInCounterFontSize,
  dailyStreakLockInDisplayCount,
} from "@/lib/academy/lessons/daily-streak-lock-in";
import { reportAcademyMediaFailed } from "@/lib/academy/media/media-failure-client";

type LessonDailyStreakLockInProps = {
  /** Live day-streak count from lesson completion, when known. */
  dayStreak?: number;
  /**
   * Finished illustration path. Defaults to
   * `DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC`. Empty keeps the placeholder.
   */
  illustrationSrc?: string;
};

function DailyStreakPlaceholderBadge() {
  return (
    <div
      className="relative grid size-[min(220px,52vw)] place-items-center rounded-full border-[6px] border-[#FFA503] bg-[radial-gradient(circle_at_35%_30%,#FFE08A_0%,#FFB822_55%,#E89B00_100%)] shadow-[0_16px_22px_rgba(120,70,10,.22)]"
      data-daily-streak-placeholder=""
      role="img"
      aria-label="Daily streak badge"
    >
      <FlameIcon className="size-[min(96px,24vw)] text-[#031F82]" />
    </div>
  );
}

function DailyStreakCounterOverlay({ dayCount }: { dayCount: number }) {
  const streakAriaLabel = `${dayCount}-day streak`;

  return (
    <div
      className="absolute grid place-items-center overflow-hidden"
      style={{
        left: DAILY_STREAK_LOCK_IN_COUNTER_BOX.left,
        top: DAILY_STREAK_LOCK_IN_COUNTER_BOX.top,
        width: DAILY_STREAK_LOCK_IN_COUNTER_BOX.width,
        height: DAILY_STREAK_LOCK_IN_COUNTER_BOX.height,
        containerType: "size",
      }}
      data-daily-streak-counter=""
      data-daily-streak-counter-value={String(dayCount)}
      role="img"
      aria-label={streakAriaLabel}
    >
      <span
        className="select-none text-center font-heading font-extrabold leading-none tracking-tight text-white"
        style={{ fontSize: dailyStreakLockInCounterFontSize(dayCount) }}
        aria-hidden
      >
        {dayCount}
      </span>
    </div>
  );
}

/**
 * Isolated Daily Streak lock-in body. The 9:16 illustration stays aspect-locked
 * so the live flip-counter overlay stays aligned at every viewport size.
 */
export function LessonDailyStreakLockIn({
  dayStreak,
  illustrationSrc = DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC,
}: LessonDailyStreakLockInProps) {
  const src = illustrationSrc.trim();
  const [imageFailed, setImageFailed] = useState(false);
  const displayCount = dailyStreakLockInDisplayCount(dayStreak);

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  const showImage = Boolean(src) && !imageFailed;

  return (
    <div
      className="flex min-h-0 flex-1 flex-col items-center bg-white px-6 pb-0 pt-[60px]"
      data-daily-streak-lock-in=""
    >
      <div
        className="flex min-h-0 w-full flex-1 items-center justify-center [container-type:size]"
        data-daily-streak-illustration-fit=""
      >
        <div
          className="relative bg-white"
          data-daily-streak-illustration=""
          data-daily-streak-illustration-src={src || undefined}
          style={
            showImage
              ? {
                  aspectRatio: "9 / 16",
                  width: "min(100cqw, calc(100cqh * 9 / 16))",
                  containerType: "size",
                }
              : undefined
          }
        >
          {showImage ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt="Daily streak"
                width={DAILY_STREAK_LOCK_IN_ILLUSTRATION_WIDTH}
                height={DAILY_STREAK_LOCK_IN_ILLUSTRATION_HEIGHT}
                className="absolute inset-0 h-full w-full"
                decoding="async"
                loading="eager"
                onError={() => {
                  setImageFailed(true);
                  reportAcademyMediaFailed(src, "image");
                }}
              />
              <DailyStreakCounterOverlay dayCount={displayCount} />
            </>
          ) : (
            <DailyStreakPlaceholderBadge />
          )}
        </div>
      </div>
      <h2 className="mt-3 shrink-0 text-center font-heading text-[34px] font-extrabold leading-10 tracking-[-0.3px] text-[#031F82]">
        Daily streak
      </h2>
      <p className="mt-3 shrink-0 text-center font-sans text-[16px] font-medium text-[#5A6A99]">
        {DAILY_STREAK_LOCK_IN_COPY}
      </p>
    </div>
  );
}
