/** Delay between reward lines zooming in. */
export const REWARD_LINE_STAGGER_MS = 360;

export type LessonCloseRewardIcon = "academy" | "perfect" | "streak";

export type LessonCloseRewardLine = {
  id: "base" | "perfect" | "bonus";
  icon: LessonCloseRewardIcon;
  label: string;
  /** Shown under the label. */
  detail?: string;
  coins: number;
};

/** Lines on the lesson close screen. Perfect and bonus lines are omitted at zero. */
export function lessonCloseRewardLines(input: {
  base: number;
  perfect: boolean;
  perfectBonus: number;
  bonusCoins: number;
  runs: number;
}): LessonCloseRewardLine[] {
  const lines: LessonCloseRewardLine[] = [
    {
      id: "base",
      icon: "academy",
      label: "Academy points",
      detail: "Lesson complete",
      coins: input.base,
    },
  ];

  if (input.perfect && input.perfectBonus > 0) {
    lines.push({
      id: "perfect",
      icon: "perfect",
      label: "No-mistakes bonus",
      detail: "Perfect lesson",
      coins: input.perfectBonus,
    });
  }

  const bonus = Math.max(0, Math.floor(input.bonusCoins));
  const runs = Math.max(0, Math.floor(input.runs));
  if (bonus > 0 && runs >= 1) {
    lines.push({
      id: "bonus",
      icon: "streak",
      label: "Consecutive good answers",
      detail: "Best streak",
      coins: bonus,
    });
  }

  return lines;
}

export function lessonCloseRewardTotal(lines: readonly LessonCloseRewardLine[]): number {
  return lines.reduce((sum, line) => sum + line.coins, 0);
}
