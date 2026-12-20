// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LessonDailyStreakLockIn } from "@/components/academy/lesson/lesson-daily-streak-lock-in";
import {
  DAILY_STREAK_LOCK_IN_COPY,
  DAILY_STREAK_LOCK_IN_COUNTER_BOX,
  DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC,
} from "@/lib/academy/lessons/daily-streak-lock-in";

afterEach(() => {
  cleanup();
});

function counterOverlay(): HTMLElement {
  const overlay = document.querySelector("[data-daily-streak-counter]");
  if (!(overlay instanceof HTMLElement)) {
    throw new Error("streak counter overlay is missing");
  }
  return overlay;
}

describe("LessonDailyStreakLockIn", () => {
  it("paints the finished illustration, live counter, and lock-in copy", () => {
    render(<LessonDailyStreakLockIn dayStreak={3} />);

    expect(screen.getByRole("heading", { name: "Daily streak" })).toBeTruthy();
    expect(screen.getByText(DAILY_STREAK_LOCK_IN_COPY)).toBeTruthy();
    expect(screen.getByAltText("Daily streak").getAttribute("src")).toBe(
      DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC,
    );
    expect(
      document
        .querySelector("[data-daily-streak-illustration]")
        ?.getAttribute("data-daily-streak-illustration-src"),
    ).toBe("/assets/illustrations/daily-streak-screen4-r1.webp");
    expect(document.querySelector("[data-daily-streak-placeholder]")).toBeNull();
    expect(counterOverlay().getAttribute("data-daily-streak-counter-value")).toBe(
      "3",
    );
    expect(screen.getByRole("img", { name: "3-day streak" })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/beta/i);
    expect(document.body.textContent).not.toMatch(/\bXP\b/);
  });

  it("positions the live number inside the cobalt flip-counter tile", () => {
    render(<LessonDailyStreakLockIn dayStreak={7} />);

    const overlay = counterOverlay();
    expect(Number.parseFloat(overlay.style.left)).toBe(
      Number.parseFloat(DAILY_STREAK_LOCK_IN_COUNTER_BOX.left),
    );
    expect(Number.parseFloat(overlay.style.top)).toBe(
      Number.parseFloat(DAILY_STREAK_LOCK_IN_COUNTER_BOX.top),
    );
    expect(Number.parseFloat(overlay.style.width)).toBe(
      Number.parseFloat(DAILY_STREAK_LOCK_IN_COUNTER_BOX.width),
    );
    expect(Number.parseFloat(overlay.style.height)).toBe(
      Number.parseFloat(DAILY_STREAK_LOCK_IN_COUNTER_BOX.height),
    );
    expect(overlay.textContent).toBe("7");
  });

  it("renders 1-digit, 2-digit, and 3-digit streak counts in the overlay", () => {
    const { rerender } = render(<LessonDailyStreakLockIn dayStreak={4} />);
    expect(counterOverlay().textContent).toBe("4");
    expect(screen.getByRole("img", { name: "4-day streak" })).toBeTruthy();

    rerender(<LessonDailyStreakLockIn dayStreak={12} />);
    expect(counterOverlay().textContent).toBe("12");
    expect(screen.getByRole("img", { name: "12-day streak" })).toBeTruthy();

    rerender(<LessonDailyStreakLockIn dayStreak={128} />);
    expect(counterOverlay().textContent).toBe("128");
    expect(screen.getByRole("img", { name: "128-day streak" })).toBeTruthy();
  });

  it("falls back to 1 when the streak count is missing or zero", () => {
    const { rerender } = render(<LessonDailyStreakLockIn />);
    expect(counterOverlay().textContent).toBe("1");
    expect(screen.getByRole("img", { name: "1-day streak" })).toBeTruthy();

    rerender(<LessonDailyStreakLockIn dayStreak={0} />);
    expect(counterOverlay().textContent).toBe("1");
    expect(screen.getByRole("img", { name: "1-day streak" })).toBeTruthy();
  });

  it("keeps the placeholder when an empty illustration path is passed", () => {
    render(<LessonDailyStreakLockIn dayStreak={1} illustrationSrc="" />);

    expect(document.querySelector("[data-daily-streak-placeholder]")).toBeTruthy();
    expect(document.querySelector("[data-daily-streak-counter]")).toBeNull();
  });
});
