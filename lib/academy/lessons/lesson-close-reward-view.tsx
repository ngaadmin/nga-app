import type { ReactNode, Ref } from "react";
import { coinWord } from "@/lib/copy/coin-word";
import {
  lessonCloseRewardLines,
  lessonCloseRewardTotal,
  REWARD_LINE_STAGGER_MS,
  type LessonCloseRewardIcon,
} from "@/lib/academy/lessons/lesson-close-rewards";
import { cn } from "@/lib/utils/cn";

const COIN_STYLE = {
  background:
    "radial-gradient(circle at 35% 30%, #FFE08A 0%, #FFB822 55%, #E89B00 100%)",
  boxShadow:
    "inset 0 0 0 3px #E89B00, inset 0 0 0 6px rgba(255,224,138,.55)",
} as const;

type LessonCloseRewardViewProps = {
  xpReward: number;
  perfectStreakBonus: number;
  perfectStreak: boolean;
  bonusCoins?: number;
  bonusRuns?: number;
  /** Count-up value. Omit to show the finished total. */
  shown?: number;
  animate?: boolean;
  /** Hide the sum while it flies to the counter. */
  concealed?: boolean;
  /** Kept for callers; banking now advances off this screen. */
  cashedIn?: boolean;
  /** Pop the total once the count-up finishes. */
  pop?: boolean;
  totalRef?: Ref<HTMLParagraphElement>;
  className?: string;
};

function RewardIcon({ icon }: { icon: LessonCloseRewardIcon }) {
  if (icon === "perfect") {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#031F82" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3.2 14.6 8.6l5.9.8-4.3 4.1 1.1 5.9L12 16.6l-5.3 2.8 1.1-5.9L3.5 9.4l5.9-.8z" />
      </svg>
    );
  }
  if (icon === "streak") {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#031F82" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#031F82" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20" />
      <path d="m9.5 10.5 2 2 3.5-4" />
    </svg>
  );
}

/** Receipt rows and the running coin total on the lesson tally screen. */
export function LessonCloseRewardView({
  xpReward,
  perfectStreakBonus,
  perfectStreak,
  bonusCoins = 0,
  bonusRuns = 0,
  shown,
  animate = false,
  concealed = false,
  pop = false,
  totalRef,
  className,
}: LessonCloseRewardViewProps): ReactNode {
  const lines = lessonCloseRewardLines({
    base: xpReward,
    perfect: perfectStreak,
    perfectBonus: perfectStreakBonus,
    bonusCoins,
    runs: bonusRuns,
  });
  const finalTotal = lessonCloseRewardTotal(lines);
  const visible = shown ?? finalTotal;
  const totalLabel = `+${finalTotal.toLocaleString()}`;
  const totalName = `Total ${totalLabel} ${coinWord(finalTotal)}`;

  return (
    <div className={cn("flex w-full flex-1 flex-col", className)}>
      <div className="w-full rounded-[22px] bg-white/70 px-[18px] py-1 shadow-[0_6px_24px_rgba(3,31,130,.05)]">
        {lines.map((line, index) => (
          <div
            key={line.id}
            data-reward-line={line.id}
            className={cn(
              "flex min-h-[74px] items-center gap-3.5 py-3",
              index > 0 && "border-t border-[#E3EEF6]",
              animate && "lesson-reward-line",
            )}
            style={animate ? { animationDelay: `${index * REWARD_LINE_STAGGER_MS}ms` } : undefined}
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[#EAF4FC]" aria-hidden>
              <RewardIcon icon={line.icon} />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block font-sans text-[16px] font-semibold leading-tight text-[#031F82]">
                {line.label}
              </span>
              {line.detail ? (
                <span className="mt-0.5 block font-sans text-[13px] font-medium leading-tight text-[#5A6A99]">
                  {line.detail}
                </span>
              ) : null}
            </span>
            <span className="shrink-0 font-heading text-[19px] font-extrabold tabular-nums text-[#031F82]">
              {`+${line.coins.toLocaleString()}`}
            </span>
          </div>
        ))}
      </div>
      <div
        className={cn(
          "mt-auto flex flex-col items-center pb-2 pt-[18px]",
          concealed && "invisible",
        )}
      >
        <p className="font-sans text-[14px] font-semibold tracking-[0.2px] text-[#5A6A99]">
          Running total
        </p>
        <div className="mt-2 flex items-center gap-3.5">
          <span className="size-[52px] shrink-0 rounded-full" style={COIN_STYLE} aria-hidden />
          <p
            ref={totalRef}
            data-lesson-reward-total={finalTotal}
            data-reward-label={totalLabel}
            aria-label={totalName}
            className={cn(
              "font-heading text-[56px] font-extrabold tabular-nums leading-none tracking-[-1px] text-[#031F82]",
              pop && "lesson-close-total-pop",
            )}
          >
            {`+${visible.toLocaleString()}`}
          </p>
        </div>
        <p className="mt-1.5 font-sans text-[16px] font-semibold text-[#031F82]">
          {coinWord(visible)}
        </p>
      </div>
    </div>
  );
}

export { REWARD_LINE_STAGGER_MS };
