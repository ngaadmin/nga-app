// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LessonDailyStreakLockIn } from "@/components/academy/lesson/lesson-daily-streak-lock-in";
import {
  DAILY_STREAK_LOCK_IN_COPY,
  DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC,
} from "@/lib/academy/lessons/daily-streak-lock-in";

afterEach(() => {
  cleanup();
});

describe("LessonDailyStreakLockIn", () => {
  it("paints the placeholder badge and the lock-in copy", () => {
    render(<LessonDailyStreakLockIn dayStreak={3} />);

    expect(screen.getByRole("heading", { name: "Daily streak" })).toBeTruthy();
    expect(screen.getByText(DAILY_STREAK_LOCK_IN_COPY)).toBeTruthy();
    expect(screen.getByText("3-day streak")).toBeTruthy();
    expect(document.querySelector("[data-daily-streak-placeholder]")).toBeTruthy();
    expect(
      document
        .querySelector("[data-daily-streak-illustration]")
        ?.getAttribute("data-daily-streak-illustration-src"),
    ).toBe(DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC || null);
    expect(document.body.textContent).not.toMatch(/beta/i);
    expect(document.body.textContent).not.toMatch(/\bXP\b/);
  });

  it("swaps in a finished illustration when a path is provided", () => {
    render(
      <LessonDailyStreakLockIn
        dayStreak={1}
        illustrationSrc="/assets/illustrations/streak/daily-streak-lock-in.webp"
      />,
    );

    expect(screen.getByAltText("Daily streak").getAttribute("src")).toContain(
      "daily-streak-lock-in.webp",
    );
    expect(screen.getByText("1-day streak")).toBeTruthy();
    expect(document.querySelector("[data-daily-streak-placeholder]")).toBeNull();
  });
});
