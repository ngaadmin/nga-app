import { currentAccountLocalKey } from "@/lib/onboarding/account-local-key";
import {
  readStoredPractice,
  toLocalDateKey,
} from "@/lib/dashboard/streak-practice";

/**
 * Once-per-day Daily Streak lock-in seen dates, keyed by learner.
 * Survives tab close so a second lesson the same local day stays skipped.
 */
export const DAILY_STREAK_LOCK_IN_SEEN_KEY =
  "nga_daily_streak_lock_in_seen_v1";

/** Guest / unauthenticated fallback when no session is on the device. */
export const DAILY_STREAK_LOCK_IN_GUEST_FALLBACK_KEY = "guest";

/**
 * Finished Daily Streak lock-in illustration. Versioned filename because
 * `/assets/illustrations/*` is cached for a year.
 */
export const DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC =
  "/assets/illustrations/daily-streak-screen4-r1.webp";

export const DAILY_STREAK_LOCK_IN_COPY =
  "Streak secured. Keep playing to earn more coins.";

/** Intrinsic size of the lock-in illustration (9:16). */
export const DAILY_STREAK_LOCK_IN_ILLUSTRATION_WIDTH = 720;
export const DAILY_STREAK_LOCK_IN_ILLUSTRATION_HEIGHT = 1280;

/**
 * Cobalt flip-counter tile on the 720x1280 illustration, as percentages of
 * the uncropped 9:16 box.
 */
export const DAILY_STREAK_LOCK_IN_COUNTER_BOX = {
  left: "19.17%",
  top: "26.80%",
  width: "15.97%",
  height: "10.78%",
} as const;

/**
 * Live count painted in the flip-counter tile. Completing today's lesson
 * locks in at least a 1-day streak, so a missing or zero count displays 1.
 */
export function dailyStreakLockInDisplayCount(
  dayStreak?: number | null,
): number {
  if (
    typeof dayStreak === "number" &&
    Number.isInteger(dayStreak) &&
    dayStreak > 0
  ) {
    return dayStreak;
  }
  return 1;
}

/** Scale the tile numeral so 2- and 3-digit streaks stay inside the cobalt box. */
export function dailyStreakLockInCounterFontSize(dayCount: number): string {
  const digits = String(Math.max(1, Math.floor(dayCount))).length;
  if (digits <= 1) return "min(68cqh, 72cqw)";
  if (digits === 2) return "min(54cqh, 46cqw)";
  return "min(42cqh, 32cqw)";
}

type SeenStore = Record<string, string>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseDateKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

export function parseDailyStreakLockInSeenStore(raw: string | null): SeenStore {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return {};
    const store: SeenStore = {};
    for (const [learnerKey, value] of Object.entries(parsed)) {
      const dateKey = parseDateKey(value);
      if (!learnerKey.trim() || !dateKey) continue;
      store[learnerKey] = dateKey;
    }
    return store;
  } catch {
    return {};
  }
}

function readSeenStore(): SeenStore {
  if (typeof window === "undefined") return {};
  return parseDailyStreakLockInSeenStore(
    window.localStorage.getItem(DAILY_STREAK_LOCK_IN_SEEN_KEY),
  );
}

function writeSeenStore(store: SeenStore): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    DAILY_STREAK_LOCK_IN_SEEN_KEY,
    JSON.stringify(store),
  );
}

/** Learner bucket for the signed-in, guest, or unauthenticated session. */
export function dailyStreakLockInLearnerKey(
  override?: string | null,
): string {
  const trimmed = override?.trim();
  if (trimmed) return trimmed;
  return currentAccountLocalKey() ?? DAILY_STREAK_LOCK_IN_GUEST_FALLBACK_KEY;
}

export function hasSeenDailyStreakLockInToday(args: {
  learnerKey?: string | null;
  now?: Date;
}): boolean {
  const learnerKey = dailyStreakLockInLearnerKey(args.learnerKey);
  const today = toLocalDateKey(args.now ?? new Date());
  return readSeenStore()[learnerKey] === today;
}

export function markDailyStreakLockInSeen(args: {
  learnerKey?: string | null;
  now?: Date;
} = {}): void {
  if (typeof window === "undefined") return;
  const learnerKey = dailyStreakLockInLearnerKey(args.learnerKey);
  const today = toLocalDateKey(args.now ?? new Date());
  const store = readSeenStore();
  store[learnerKey] = today;
  writeSeenStore(store);
}

/**
 * True when the live practice record already counted today.
 * Snapshot `lastPractice` *before* `recordLessonPractice()`, which always
 * writes today. This signal is device-global, so it must not hide the
 * lock-in screen for a different learner on the same device.
 */
export function streakAlreadyUpdatedToday(args: {
  lastPracticeBeforeCashIn?: string | null;
  now?: Date;
} = {}): boolean {
  const today = toLocalDateKey(args.now ?? new Date());
  const lastPractice =
    args.lastPracticeBeforeCashIn !== undefined
      ? args.lastPracticeBeforeCashIn
      : typeof window === "undefined"
        ? null
        : readStoredPractice().lastPractice;
  return lastPractice === today;
}

export function shouldShowDailyStreakLockIn(args: {
  learnerKey?: string | null;
  now?: Date;
} = {}): boolean {
  return !hasSeenDailyStreakLockInToday(args);
}

/** Day streak to paint on the lock-in screen, when the completion flow has one. */
export function readDailyStreakLockInDayCount(): number {
  if (typeof window === "undefined") return 0;
  return readStoredPractice().dayStreak;
}
