// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonCompletionPane } from "@/components/academy/lesson/lesson-completion-pane";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock("@/lib/academy/lessons/coin-counter-flight", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/academy/lessons/coin-counter-flight")>();
  return {
    ...actual,
    lessonMotionEnabled: () => false,
    flyLessonTotalToCoinCounter: (
      _node: HTMLElement,
      _label: string,
      done: () => void,
    ) => done(),
  };
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }) as unknown as typeof window.matchMedia;
});

const baseProps = {
  xpReward: 100,
  perfectStreakBonus: 50,
  perfectStreak: true,
  bonusCoins: 30,
  bonusRuns: 3,
  achievementSkillId: "stop-and-think",
  lessonNumber: 1,
  moduleNumber: 1,
  lessonTitle: "Catch Impulse Spending",
  skillMedalTier: "bronze" as const,
  medalId: "medal-skill1-bronze" as const,
  skillName: "Catch Impulse Spending",
  leadCharacter: "Lars",
  spendableXp: 0,
};

describe("lesson completion 3-screen celebration", () => {
  it("walks congrats, tally, bank, then medal for a bronze lesson", async () => {
    const onCashIn = vi.fn(async () => ({ ok: true as const, balance: 180 }));
    const onContinue = vi.fn();
    const { rerender } = render(
      <LessonCompletionPane {...baseProps} onCashIn={onCashIn} onContinue={onContinue} />,
    );

    expect(screen.getByRole("heading", { name: "You did it!" })).toBeTruthy();
    expect(screen.getByText(/Lesson complete/)).toBeTruthy();
    expect(screen.getByText("Catch Impulse Spending")).toBeTruthy();
    expect(screen.getByAltText("Lars celebrating").getAttribute("src")).toContain(
      "lars-celebrating-512.webp",
    );
    expect(screen.getByLabelText("0 coins")).toBeTruthy();
    expect(document.querySelector("[data-celebration-step='congrats']")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Great work!" })).toBeNull();
    expect(screen.queryByText("Medal earned!")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByRole("heading", { name: "Great work!" })).toBeTruthy();
    expect(screen.getByText("Here's what you earned this lesson")).toBeTruthy();
    expect(screen.getByText("Academy points")).toBeTruthy();
    expect(screen.getByText("No-mistakes bonus")).toBeTruthy();
    expect(screen.getByText("Consecutive good answers")).toBeTruthy();
    expect(screen.getByText("Best streak")).toBeTruthy();
    expect(document.querySelector("[data-lesson-reward-total='180']")).toBeTruthy();
    expect(screen.queryByText("🎓")).toBeNull();
    expect(document.body.innerHTML).not.toContain("penny-master-512.webp");

    const bank = await screen.findByRole("button", { name: "Bank My Coins" });
    await waitFor(() => expect(bank).toHaveProperty("disabled", false));
    fireEvent.click(bank);

    await waitFor(() => expect(onCashIn).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(document.querySelector("[data-celebration-step='medal']")).toBeTruthy(),
    );

    rerender(
      <LessonCompletionPane
        {...baseProps}
        spendableXp={180}
        onCashIn={onCashIn}
        onContinue={onContinue}
      />,
    );

    expect(screen.getByRole("heading", { name: "Medal earned!" })).toBeTruthy();
    expect(screen.getByText("Bronze medal")).toBeTruthy();
    expect(screen.getByText(/Skill unlocked:/)).toBeTruthy();
    expect(screen.getByLabelText("180 coins")).toBeTruthy();
    expect(screen.getByAltText(/bronze medal/i).getAttribute("src")).toContain("medal-skill1-bronze");

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("skips the medal screen when the lesson has no medal", async () => {
    const onCashIn = vi.fn(async () => ({ ok: true as const, balance: 100 }));
    const onContinue = vi.fn();
    render(
      <LessonCompletionPane
        {...baseProps}
        perfectStreak={false}
        bonusCoins={0}
        bonusRuns={0}
        lessonNumber={7}
        skillMedalTier={null}
        medalId={undefined}
        suppressMedal
        onCashIn={onCashIn}
        onContinue={onContinue}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const bank = await screen.findByRole("button", { name: "Bank My Coins" });
    await waitFor(() => expect(bank).toHaveProperty("disabled", false));
    fireEvent.click(bank);

    await waitFor(() => expect(onCashIn).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("heading", { name: "Medal earned!" })).toBeNull();
    expect(document.querySelector("[data-celebration-step='tally']")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("uses the cohort celebrating portrait when a lead is named", () => {
    render(
      <LessonCompletionPane
        {...baseProps}
        leadCharacter="Holly"
        portraitSrc="/assets/illustrations/characters/holly/holly-celebrating-512.webp"
        onCashIn={() => {}}
        onContinue={() => {}}
      />,
    );
    expect(screen.getByAltText("Holly celebrating").getAttribute("src")).toContain(
      "holly-celebrating-512.webp",
    );
  });
});
