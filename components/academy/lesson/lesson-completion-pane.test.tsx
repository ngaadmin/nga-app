// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonCompletionPane } from "@/components/academy/lesson/lesson-completion-pane";
import {
  DAILY_STREAK_LOCK_IN_COPY,
  DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC,
} from "@/lib/academy/lessons/daily-streak-lock-in";
import {
  completeAcademyMilestone,
  defaultAcademyMilestones,
  saveAcademyMilestones,
} from "@/lib/dashboard/academy-progress-storage";
import { shouldShowAcademyTestingCompletePopup } from "@/lib/dashboard/academy-testing-cutoff";
import { LEARNING_STREAK_STORAGE_KEY } from "@/lib/dashboard/streak-practice";
import {
  createGuestAccessSession,
  saveUserSession,
  type UserSession,
} from "@/lib/onboarding/guest-session";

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
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.useRealTimers();
});

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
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

function seedGuest(genericProfileId: string, username: string): void {
  saveUserSession(
    createGuestAccessSession({
      username,
      genericProfileId,
      curriculumCohort: "explorer",
    }),
  );
}

function seedRegistered(userId: string, username: string): void {
  saveUserSession({
    accessMode: "registered",
    username,
    ageTier: "explorer",
    curriculumCohort: "explorer",
    accountStatus: "ACTIVE",
    accountRole: "child",
    createdAt: "2026-12-20T00:00:00.000Z",
    supabaseUserId: userId,
  } as UserSession);
}

function seedDayStreak(dayStreak: number, lastPractice: string): void {
  const payload = JSON.stringify({
    dayStreak,
    bestStreak: dayStreak,
    lastPractice,
  });
  window.localStorage.setItem(LEARNING_STREAK_STORAGE_KEY, payload);
  window.sessionStorage.setItem(LEARNING_STREAK_STORAGE_KEY, payload);
}

async function cashInBronzeLesson(
  onCashIn: () => Promise<{ ok: true; balance: number }>,
  onContinue: () => void,
  props: Record<string, unknown> = {},
) {
  const merged = { ...baseProps, ...props };
  const view = render(
    <LessonCompletionPane {...merged} onCashIn={onCashIn} onContinue={onContinue} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  const bank = await screen.findByRole("button", { name: "Bank My Coins" });
  await waitFor(() => expect(bank).toHaveProperty("disabled", false));
  fireEvent.click(bank);
  await waitFor(() => expect(onCashIn).toHaveBeenCalledTimes(1));
  return view;
}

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
    expect(screen.getByText(DAILY_STREAK_LOCK_IN_COPY)).toBeTruthy();
    expect(onContinue).not.toHaveBeenCalled();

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
    expect(screen.getByText(DAILY_STREAK_LOCK_IN_COPY)).toBeTruthy();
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

describe("daily streak lock-in close screen", () => {
  it("shows the 4th screen on the first completed lesson of the day", async () => {
    seedGuest("guest-lars", "lars");
    seedDayStreak(1, "2026-12-20");
    const onCashIn = vi.fn(async () => ({ ok: true as const, balance: 180 }));
    const onContinue = vi.fn();

    await cashInBronzeLesson(onCashIn, onContinue);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(document.querySelector("[data-celebration-step='streak']")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Daily streak" })).toBeTruthy();
    expect(screen.getByText(DAILY_STREAK_LOCK_IN_COPY)).toBeTruthy();
    expect(screen.getByAltText("Daily streak").getAttribute("src")).toBe(
      DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC,
    );
    expect(
      document
        .querySelector("[data-daily-streak-counter]")
        ?.getAttribute("data-daily-streak-counter-value"),
    ).toBe("1");
    expect(screen.getByRole("img", { name: "1-day streak" })).toBeTruthy();
    expect(document.querySelector("[data-daily-streak-placeholder]")).toBeNull();
    expect(onContinue).not.toHaveBeenCalled();
  });

  it("skips the 4th screen on a second completed lesson the same day", async () => {
    seedGuest("guest-lars", "lars");
    const onCashIn = vi.fn(async () => ({ ok: true as const, balance: 180 }));
    const onContinue = vi.fn();

    await cashInBronzeLesson(onCashIn, onContinue);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(DAILY_STREAK_LOCK_IN_COPY)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onContinue).toHaveBeenCalledTimes(1);

    cleanup();
    const onCashInAgain = vi.fn(async () => ({ ok: true as const, balance: 280 }));
    const onContinueAgain = vi.fn();
    await cashInBronzeLesson(onCashInAgain, onContinueAgain, { lessonNumber: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.queryByText(DAILY_STREAK_LOCK_IN_COPY)).toBeNull();
    expect(onContinueAgain).toHaveBeenCalledTimes(1);
  });

  it("shows the 4th screen again on the next local calendar day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 20, 12, 0, 0));
    seedGuest("guest-lars", "lars");

    const onCashIn = vi.fn(async () => ({ ok: true as const, balance: 180 }));
    const onContinue = vi.fn();
    await cashInBronzeLesson(onCashIn, onContinue);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(DAILY_STREAK_LOCK_IN_COPY)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    cleanup();
    vi.setSystemTime(new Date(2026, 11, 21, 9, 0, 0));
    const onCashInNextDay = vi.fn(async () => ({ ok: true as const, balance: 280 }));
    const onContinueNextDay = vi.fn();
    await cashInBronzeLesson(onCashInNextDay, onContinueNextDay, { lessonNumber: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByText(DAILY_STREAK_LOCK_IN_COPY)).toBeTruthy();
    expect(onContinueNextDay).not.toHaveBeenCalled();
  });

  it("scopes the seen flag per learner so another learner still sees the screen", async () => {
    seedGuest("guest-lars", "lars");
    const onCashIn = vi.fn(async () => ({ ok: true as const, balance: 180 }));
    const onContinue = vi.fn();
    await cashInBronzeLesson(onCashIn, onContinue);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    cleanup();
    seedRegistered("22222222-2222-2222-2222-222222222222", "holly");
    const onCashInHolly = vi.fn(async () => ({ ok: true as const, balance: 180 }));
    const onContinueHolly = vi.fn();
    await cashInBronzeLesson(onCashInHolly, onContinueHolly);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByText(DAILY_STREAK_LOCK_IN_COPY)).toBeTruthy();
    expect(onContinueHolly).not.toHaveBeenCalled();
  });

  it("keeps the Module 1 thank-you popup path after the streak screen on lesson 9", async () => {
    seedGuest("guest-lars", "lars");
    let milestones = defaultAcademyMilestones();
    for (let id = 1; id <= 9; id += 1) {
      milestones = completeAcademyMilestone(id, milestones);
    }
    saveAcademyMilestones(milestones);

    const onCashIn = vi.fn(async () => ({ ok: true as const, balance: 180 }));
    const onContinue = vi.fn();
    await cashInBronzeLesson(onCashIn, onContinue, {
      lessonNumber: 9,
      medalId: "medal-skill1-gold",
      skillMedalTier: "gold",
    });

    expect(screen.getByRole("heading", { name: "Medal earned!" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(DAILY_STREAK_LOCK_IN_COPY)).toBeTruthy();
    expect(onContinue).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(shouldShowAcademyTestingCompletePopup(milestones)).toBe(true);
  });

  it("paints a live 2-digit streak in the flip-counter overlay", async () => {
    seedGuest("guest-lars", "lars");
    seedDayStreak(12, "2026-12-20");
    const onCashIn = vi.fn(async () => ({ ok: true as const, balance: 180 }));
    const onContinue = vi.fn();

    await cashInBronzeLesson(onCashIn, onContinue);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(
      document
        .querySelector("[data-daily-streak-counter]")
        ?.getAttribute("data-daily-streak-counter-value"),
    ).toBe("12");
    expect(screen.getByRole("img", { name: "12-day streak" })).toBeTruthy();
  });

  it("falls back to a 1-day streak when completion has no stored count", async () => {
    seedGuest("guest-lars", "lars");
    const onCashIn = vi.fn(async () => ({ ok: true as const, balance: 180 }));
    const onContinue = vi.fn();

    await cashInBronzeLesson(onCashIn, onContinue);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(
      document
        .querySelector("[data-daily-streak-counter]")
        ?.getAttribute("data-daily-streak-counter-value"),
    ).toBe("1");
  });
});
