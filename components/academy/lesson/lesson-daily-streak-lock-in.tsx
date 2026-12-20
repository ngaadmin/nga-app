"use client";

import { useEffect, useState } from "react";
import { FlameIcon } from "@/lib/dashboard/icons";
import {
  DAILY_STREAK_LOCK_IN_COPY,
  DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC,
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

/**
 * Isolated Daily Streak lock-in body. Illustration, heading, and copy live
 * here so the finished art can replace the placeholder without touching the
 * rest of the lesson close sequence.
 */
export function LessonDailyStreakLockIn({
  dayStreak = 0,
  illustrationSrc = DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC,
}: LessonDailyStreakLockInProps) {
  const src = illustrationSrc.trim();
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  const showImage = Boolean(src) && !imageFailed;
  const streakLabel =
    dayStreak === 1 ? "1-day streak" : dayStreak > 1 ? `${dayStreak}-day streak` : null;

  return (
    <div
      className="flex min-h-0 flex-1 flex-col items-center px-6 pb-0 pt-[60px]"
      data-daily-streak-lock-in=""
    >
      <div className="relative mt-auto grid h-[min(330px,42vh)] w-full max-w-[342px] place-items-center">
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 size-[min(360px,88vw)] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(circle,rgba(255,184,34,.34) 0%,rgba(255,196,80,.18) 38%,rgba(255,214,130,.06) 60%,rgba(255,214,130,0) 72%)",
          }}
          aria-hidden
        />
        <div
          className="relative grid place-items-center"
          data-daily-streak-illustration=""
          data-daily-streak-illustration-src={src || undefined}
        >
          {showImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt="Daily streak"
              className="relative block h-[min(290px,42vh)] w-auto max-w-[min(290px,78vw)] object-contain object-center drop-shadow-[0_16px_22px_rgba(120,70,10,.22)]"
              decoding="async"
              loading="eager"
              onError={() => {
                setImageFailed(true);
                reportAcademyMediaFailed(src, "image");
              }}
            />
          ) : (
            <DailyStreakPlaceholderBadge />
          )}
        </div>
      </div>
      {streakLabel ? (
        <p className="mt-[22px] text-center font-sans text-[14px] font-semibold uppercase tracking-[1.4px] text-[#C88202]">
          {streakLabel}
        </p>
      ) : (
        <div className="mt-[22px]" />
      )}
      <h2 className="mt-1.5 text-center font-heading text-[34px] font-extrabold leading-10 tracking-[-0.3px] text-[#031F82]">
        Daily streak
      </h2>
      <p className="mt-3 text-center font-sans text-[16px] font-medium text-[#5A6A99]">
        {DAILY_STREAK_LOCK_IN_COPY}
      </p>
      <div className="min-h-0 flex-[0.5]" />
    </div>
  );
}
