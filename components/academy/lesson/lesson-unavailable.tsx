import Link from "next/link";
import {
  lessonTypeButtonClass,
  lessonTypeCaptionClass,
  lessonTypePromptClass,
} from "@/components/academy/lesson/lesson-shared-styles";
import { DASHBOARD_ACADEMY_PATH } from "@/lib/onboarding/guest-session";
import { cn } from "@/lib/utils/cn";

/**
 * Shown when a lesson cannot be read and this server has no earlier copy.
 * Progress is untouched. The learner can retry or go back to the map.
 */
export function LessonUnavailable({ milestoneId }: { milestoneId: number }) {
  return (
    <div
      className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-center gap-5 bg-white px-6 py-12 text-center"
      data-testid="academy-lesson-unavailable"
      role="alert"
    >
      <div aria-hidden className="text-5xl">
        🛠️
      </div>
      <h1 className={cn(lessonTypePromptClass, "text-center font-extrabold")}>
        This lesson can&apos;t load right now
      </h1>
      <p className={cn(lessonTypeCaptionClass, "text-center")}>
        Your progress is safe. Check your connection and try again in a minute.
      </p>
      <div className="flex w-full flex-col gap-3">
        <a
          href={`/dashboard/academy/lesson/${milestoneId}`}
          className={cn(
            "flex h-12 w-full items-center justify-center rounded-full bg-[#FFA503] text-[#031F82] shadow-[0_5px_0_#C88202] active:text-[16px]",
            lessonTypeButtonClass,
          )}
        >
          Try again
        </a>
        <Link
          href={DASHBOARD_ACADEMY_PATH}
          className={cn(
            "flex h-12 w-full items-center justify-center rounded-full border-2 border-[#031F82] text-[#031F82] active:text-[16px]",
            lessonTypeButtonClass,
          )}
        >
          Back to the Academy
        </Link>
      </div>
    </div>
  );
}
