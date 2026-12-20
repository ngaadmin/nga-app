// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DAILY_STREAK_LOCK_IN_COPY,
  DAILY_STREAK_LOCK_IN_COUNTER_BOX,
  DAILY_STREAK_LOCK_IN_GUEST_FALLBACK_KEY,
  DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC,
  DAILY_STREAK_LOCK_IN_SEEN_KEY,
  dailyStreakLockInCounterFontSize,
  dailyStreakLockInDisplayCount,
  dailyStreakLockInLearnerKey,
  hasSeenDailyStreakLockInToday,
  markDailyStreakLockInSeen,
  shouldShowDailyStreakLockIn,
  streakAlreadyUpdatedToday,
} from "@/lib/academy/lessons/daily-streak-lock-in";
import { LEARNING_STREAK_STORAGE_KEY } from "@/lib/dashboard/streak-practice";
import {
  createGuestAccessSession,
  saveUserSession,
  type UserSession,
} from "@/lib/onboarding/guest-session";

function localDate(year: number, monthIndex: number, day: number): Date {
  return new Date(year, monthIndex, day, 12, 0, 0);
}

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

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("daily streak lock-in copy", () => {
  it("uses coins and stays free of internal build labels", () => {
    expect(DAILY_STREAK_LOCK_IN_COPY).toBe(
      "Streak secured. Keep playing to earn more coins.",
    );
    expect(DAILY_STREAK_LOCK_IN_COPY).not.toMatch(/beta/i);
    expect(DAILY_STREAK_LOCK_IN_COPY).not.toMatch(/\bXP\b/);
  });
});

describe("daily streak lock-in illustration", () => {
  it("points at the versioned final screen-4 asset", () => {
    expect(DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC).toBe(
      "/assets/illustrations/daily-streak-screen4-r1.webp",
    );
  });

  it("keeps the cobalt flip-counter tile geometry", () => {
    expect(DAILY_STREAK_LOCK_IN_COUNTER_BOX).toEqual({
      left: "19.17%",
      top: "26.80%",
      width: "15.97%",
      height: "10.78%",
    });
  });
});

describe("dailyStreakLockInDisplayCount", () => {
  it("shows a positive integer streak count", () => {
    expect(dailyStreakLockInDisplayCount(1)).toBe(1);
    expect(dailyStreakLockInDisplayCount(12)).toBe(12);
    expect(dailyStreakLockInDisplayCount(128)).toBe(128);
  });

  it("falls back to 1 when the count is missing or zero", () => {
    expect(dailyStreakLockInDisplayCount(undefined)).toBe(1);
    expect(dailyStreakLockInDisplayCount(null)).toBe(1);
    expect(dailyStreakLockInDisplayCount(0)).toBe(1);
    expect(dailyStreakLockInDisplayCount(-3)).toBe(1);
  });
});

describe("dailyStreakLockInCounterFontSize", () => {
  it("scales down for 2-digit and 3-digit streaks", () => {
    expect(dailyStreakLockInCounterFontSize(4)).toBe("min(68cqh, 72cqw)");
    expect(dailyStreakLockInCounterFontSize(12)).toBe("min(54cqh, 46cqw)");
    expect(dailyStreakLockInCounterFontSize(128)).toBe("min(42cqh, 32cqw)");
  });
});

describe("dailyStreakLockInLearnerKey", () => {
  it("falls back to guest when no session is stored", () => {
    expect(dailyStreakLockInLearnerKey()).toBe(
      DAILY_STREAK_LOCK_IN_GUEST_FALLBACK_KEY,
    );
  });

  it("keys a registered learner by Auth uid", () => {
    seedRegistered("11111111-1111-1111-1111-111111111111", "amber4");
    expect(dailyStreakLockInLearnerKey()).toBe(
      "user:11111111-1111-1111-1111-111111111111",
    );
  });

  it("keys a guest by generic profile id", () => {
    seedGuest("guest-lars", "lars");
    expect(dailyStreakLockInLearnerKey()).toBe("guest:guest-lars");
  });
});

describe("shouldShowDailyStreakLockIn", () => {
  const today = localDate(2026, 11, 20);
  const tomorrow = localDate(2026, 11, 21);

  it("shows on the first completed lesson of the local day", () => {
    seedGuest("guest-lars", "lars");
    expect(shouldShowDailyStreakLockIn({ now: today })).toBe(true);
  });

  it("skips after this learner has already seen the lock-in today", () => {
    seedGuest("guest-lars", "lars");
    markDailyStreakLockInSeen({ now: today });
    expect(hasSeenDailyStreakLockInToday({ now: today })).toBe(true);
    expect(shouldShowDailyStreakLockIn({ now: today })).toBe(false);
  });

  it("shows again on the next local calendar day", () => {
    seedGuest("guest-lars", "lars");
    markDailyStreakLockInSeen({ now: today });
    expect(shouldShowDailyStreakLockIn({ now: today })).toBe(false);
    expect(shouldShowDailyStreakLockIn({ now: tomorrow })).toBe(true);
  });

  it("scopes the seen flag per learner on the same device", () => {
    seedGuest("guest-lars", "lars");
    markDailyStreakLockInSeen({ now: today });
    expect(shouldShowDailyStreakLockIn({ now: today })).toBe(false);

    seedGuest("guest-holly", "holly");
    expect(shouldShowDailyStreakLockIn({ now: today })).toBe(true);

    seedRegistered("22222222-2222-2222-2222-222222222222", "amber4");
    expect(shouldShowDailyStreakLockIn({ now: today })).toBe(true);

    const raw = window.localStorage.getItem(DAILY_STREAK_LOCK_IN_SEEN_KEY);
    expect(raw).toContain("guest:guest-lars");
    expect(raw).toContain("2026-12-20");
  });
});

describe("streakAlreadyUpdatedToday", () => {
  it("reads the live lastPractice signal from the completion streak record", () => {
    window.sessionStorage.setItem(
      LEARNING_STREAK_STORAGE_KEY,
      JSON.stringify({
        dayStreak: 2,
        bestStreak: 2,
        lastPractice: "2026-12-20",
      }),
    );
    expect(
      streakAlreadyUpdatedToday({ now: localDate(2026, 11, 20) }),
    ).toBe(true);
    expect(
      streakAlreadyUpdatedToday({
        lastPracticeBeforeCashIn: "2026-12-19",
        now: localDate(2026, 11, 20),
      }),
    ).toBe(false);
  });
});
