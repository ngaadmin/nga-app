import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LessonCloseRewardView } from "@/lib/academy/lessons/lesson-close-reward-view";
import {
  lessonCloseRewardLines,
  lessonCloseRewardTotal,
} from "@/lib/academy/lessons/lesson-close-rewards";

function markup(props: {
  perfectStreak: boolean;
  bonusCoins: number;
  bonusRuns: number;
  cashedIn?: boolean;
}): string {
  return renderToStaticMarkup(
    createElement(LessonCloseRewardView, {
      xpReward: 100,
      perfectStreakBonus: 50,
      perfectStreak: props.perfectStreak,
      bonusCoins: props.bonusCoins,
      bonusRuns: props.bonusRuns,
      cashedIn: props.cashedIn,
    }),
  );
}

describe("lesson close reward lines", () => {
  it("lists the academy points line on its own when nothing else was earned", () => {
    const lines = lessonCloseRewardLines({
      base: 100,
      perfect: false,
      perfectBonus: 50,
      bonusCoins: 0,
      runs: 0,
    });
    expect(lines.map((line) => line.label)).toEqual(["Academy points"]);
    expect(lines[0]?.detail).toBe("Lesson complete");
    expect(lines[0]?.icon).toBe("academy");
    expect(lines[0]?.coins).toBe(100);
    expect(lessonCloseRewardTotal(lines)).toBe(100);
  });

  it("adds the no-mistakes line only for a perfect lesson", () => {
    const lines = lessonCloseRewardLines({
      base: 100,
      perfect: true,
      perfectBonus: 50,
      bonusCoins: 0,
      runs: 0,
    });
    expect(lines.map((line) => line.id)).toEqual(["base", "perfect"]);
    expect(lines[1]?.label).toBe("No-mistakes bonus");
    expect(lines[1]?.detail).toBe("Perfect lesson");
    expect(lines[1]?.coins).toBe(50);
    expect(lessonCloseRewardTotal(lines)).toBe(150);
  });

  it("adds the consecutive-answers line with the real bonus coins", () => {
    const lines = lessonCloseRewardLines({
      base: 100,
      perfect: true,
      perfectBonus: 50,
      bonusCoins: 20,
      runs: 2,
    });
    expect(lines.map((line) => line.id)).toEqual(["base", "perfect", "bonus"]);
    expect(lines[2]?.label).toBe("Consecutive good answers");
    expect(lines[2]?.detail).toBe("Best streak");
    expect(lines[2]?.coins).toBe(20);
    expect(lessonCloseRewardTotal(lines)).toBe(170);
  });

  it("uses the same streak line for one bonus run", () => {
    const lines = lessonCloseRewardLines({
      base: 100,
      perfect: false,
      perfectBonus: 50,
      bonusCoins: 10,
      runs: 1,
    });
    expect(lines[1]?.label).toBe("Consecutive good answers");
    expect(lines[1]?.detail).toBe("Best streak");
    expect(lines[1]?.coins).toBe(10);
  });

  it("omits a bonus line when no run was earned", () => {
    const lines = lessonCloseRewardLines({
      base: 100,
      perfect: true,
      perfectBonus: 50,
      bonusCoins: 10,
      runs: 0,
    });
    expect(lines.map((line) => line.id)).toEqual(["base", "perfect"]);
  });
});

describe("lesson close screen reward rendering", () => {
  it("renders only the academy line when the lesson was not perfect", () => {
    const html = markup({ perfectStreak: false, bonusCoins: 0, bonusRuns: 0 });
    expect(html).toContain("Academy points");
    expect(html).toContain("Lesson complete");
    expect(html).toContain("+100");
    expect(html).toContain('data-reward-line="base"');
    expect(html).not.toContain("No-mistakes bonus");
    expect(html).not.toContain("Consecutive good answers");
    expect(html).toContain('data-lesson-reward-total="100"');
    expect(html).toContain("Running total");
    expect(html).not.toContain("XP");
    expect(html).not.toContain("NGA");
    expect(html).not.toContain("🎓");
    expect(html).not.toContain("penny-master-512.webp");
  });

  it("renders the perfect line and a 150 coin total", () => {
    const html = markup({ perfectStreak: true, bonusCoins: 0, bonusRuns: 0 });
    expect(html).toContain("Academy points");
    expect(html).toContain("No-mistakes bonus");
    expect(html).toContain("Perfect lesson");
    expect(html).toContain("+50");
    expect(html).not.toContain("Consecutive good answers");
    expect(html).toContain('data-lesson-reward-total="150"');
    expect(html).not.toContain("penny-master-512.webp");
  });

  it("renders the streak line only when bonus coins are above zero", () => {
    const html = markup({ perfectStreak: true, bonusCoins: 20, bonusRuns: 2 });
    expect(html).toContain("Academy points");
    expect(html).toContain("No-mistakes bonus");
    expect(html).toContain("Consecutive good answers");
    expect(html).toContain("Best streak");
    expect(html).toContain("+20");
    expect(html).toContain('data-reward-line="bonus"');
    expect(html).toContain('data-lesson-reward-total="170"');
  });

  it("omits the perfect line when a bonus was earned with a mistake", () => {
    const html = markup({ perfectStreak: false, bonusCoins: 10, bonusRuns: 1 });
    expect(html).toContain("Academy points");
    expect(html).not.toContain("No-mistakes bonus");
    expect(html).toContain("Consecutive good answers");
    expect(html).toContain('data-lesson-reward-total="110"');
  });

  it("keeps the running total visible after cash-in instead of a cashed-in stamp", () => {
    const html = markup({
      perfectStreak: true,
      bonusCoins: 20,
      bonusRuns: 2,
      cashedIn: true,
    });
    expect(html).toContain('data-lesson-reward-total="170"');
    expect(html).not.toContain("Cashed in");
    expect(html).not.toContain("🥉");
  });
});
