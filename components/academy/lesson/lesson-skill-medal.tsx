"use client";

import { useEffect, useState } from "react";
import {
  getMedalIllustrationPath,
  type MedalIllustrationId,
} from "@/lib/academy/illustrations/medal-registry";
import { getSkillRegistryRecord } from "@/lib/skills/skills-registry";
import {
  lessonCompletionHeroMedalClass,
} from "@/components/academy/lesson/lesson-shared-styles";
import { cn } from "@/lib/utils/cn";
import { reportAcademyMediaFailed } from "@/lib/academy/media/media-failure-client";

type LessonSkillMedalProps = {
  skillSlug: string;
  medalId: MedalIllustrationId;
  /** Sheet file for this medal. Wins over the registry picture for the same id. */
  src?: string;
  /** Sheet skill name. Wins over the registry label in the image alt text. */
  skillName?: string;
  label?: string;
  className?: string;
  size?: "default" | "hero" | "row" | "celebration";
};

const IMAGE_CLASS = {
  default: "block size-14 object-contain object-center sm:size-16",
  hero: "block h-auto w-full max-h-[8rem] max-w-[8rem] object-contain object-center sm:max-h-[11rem] sm:max-w-[11rem]",
  row: "block h-auto w-full max-h-[6.25rem] max-w-[6.25rem] object-contain object-center",
  celebration:
    "relative block h-[min(290px,42vh)] w-auto max-w-[min(290px,78vw)] object-contain object-center drop-shadow-[0_16px_22px_rgba(120,70,10,.22)]",
} as const;

function medalStatusLabel(medalId: MedalIllustrationId): string {
  if (medalId.endsWith("-bronze")) return "bronze";
  if (medalId.endsWith("-silver")) return "silver";
  if (medalId.endsWith("-gold")) return "gold";
  return "unlocked";
}

/**
 * Skill medal from the lesson payload / medal helper — never a generic placeholder.
 */
export function LessonSkillMedal({
  skillSlug,
  medalId,
  src,
  skillName: skillNameOverride,
  label,
  className,
  size = "default",
}: LessonSkillMedalProps) {
  const skill = getSkillRegistryRecord(skillSlug);
  const skillName = skillNameOverride?.trim() || skill?.skillName || "Skill medal";
  const statusLabel = medalStatusLabel(medalId);
  const medalSrc = src ?? getMedalIllustrationPath(medalId);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false);
  }, [medalSrc]);

  return (
    <div
      className={cn(
        "flex flex-col items-center",
        size === "hero" && lessonCompletionHeroMedalClass,
        size === "celebration" && "w-auto",
        size === "row" && "w-full max-w-[6.25rem]",
        className,
      )}
    >
      {hidden ? null : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={medalSrc}
          alt={`${skillName} ${statusLabel} medal`}
          className={IMAGE_CLASS[size]}
          decoding="async"
          loading={size === "hero" || size === "celebration" ? "eager" : "lazy"}
          onError={() => {
            setHidden(true);
            reportAcademyMediaFailed(medalSrc, "image");
          }}
        />
      )}
      {label ? (
        <p className="mt-4 max-w-[14rem] font-heading text-base font-semibold text-[#031F82] sm:text-lg">
          {label}
        </p>
      ) : null}
    </div>
  );
}
