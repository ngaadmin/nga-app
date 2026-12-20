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
 * Illustration path for the Daily Streak lock-in screen.
 * Leave empty until the final art is ready; the screen then paints the
 * on-brand placeholder badge. Swap this constant (or pass `illustrationSrc`)
 * to drop the finished asset in with no layout rewrite.
 */
export const DAILY_STREAK_LOCK_IN_ILLUSTRATION_SRC = "";

export const DAILY_STREAK_LOCK_IN_COPY =
  "Streak secured. Keep playing to earn more coins.";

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
