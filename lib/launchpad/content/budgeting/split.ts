import {
  fieldsOf,
  parseProductCashCheckAnswer,
  parseProductSalesLogAnswer,
  parseRecordJobAnswer,
  salesLogSplit,
  type LaunchpadAnswers,
} from "@/lib/launchpad/content/answers";
import type { LaunchpadFloor } from "@/lib/launchpad/content/types";

/** Default jars until screen 7 ("Now set your own split") exists. */
export const BUDGET_JARS = [
  { id: "giving", icon: "/launchpad/budgeting/jar-giving.webp" },
  { id: "emergencies", icon: "/launchpad/budgeting/jar-emergencies.webp" },
  { id: "pay", icon: "/launchpad/budgeting/jar-pay-yourself.webp" },
  { id: "grow", icon: "/launchpad/budgeting/jar-grow.webp" },
] as const;

export type BudgetJarId = (typeof BUDGET_JARS)[number]["id"];

const GIVING_BASE = 5;
const PAY_BASE = 40;
/** Each + or − moves one row by this many percentage points. */
export const BUDGET_SPLIT_STEP = 5;
const SPLIT_KEY = "lp-venture-test:budget-split";
const MONEY_MADE_KEY = "lp-venture-test:budget-money-made";
/** Set once the learner types in Money made on Set your own split. */
const MONEY_MADE_EDITED_KEY = "lp-venture-test:budget-money-made-edited";
/**
 * Set once the split page has saved a Money made the learner did not type (Level 5
 * pre-fill or blank). Older builds saved the untouched "100" default on open, so a
 * saved "100" without this marker or the edited marker is that old default.
 */
const MONEY_MADE_AUTO_KEY = "lp-venture-test:budget-money-made-auto";

/** Product kits store Level 5 sales under these keys. */
export const LEVEL5_CASH_CHECK_KEY = "l5-product-cash-check";
export const LEVEL5_SALES_LOG_KEY = "l5-product-sales-log";
/** Level 5 "Record the job" (service kits) and "See your profit" (product kits). */
export const LEVEL5_RECORD_JOB_KEY = "record_the_job";

export function stepSplitPercent(value: number, direction: 1 | -1): number {
  return Math.min(100, Math.max(0, value + direction * BUDGET_SPLIT_STEP));
}

export function readBudgetSplit(): number[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SPLIT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length !== BUDGET_JARS.length) return null;
    if (!parsed.every((value) => typeof value === "number" && value >= 0 && value <= 100)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeBudgetSplit(percents: readonly number[]): void {
  window.localStorage.setItem(SPLIT_KEY, JSON.stringify(percents));
}

/** Lesson "Money made" on Set your own split. The workbook jars use this total. */
export function readBudgetMoneyMade(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(MONEY_MADE_KEY);
    if (raw == null || !/^\d{1,5}$/.test(raw)) return null;
    return raw;
  } catch {
    return null;
  }
}

export function writeBudgetMoneyMade(digits: string): void {
  window.localStorage.setItem(MONEY_MADE_KEY, digits);
}

/** The learner typed in Money made. Their value is kept from now on. */
export function markBudgetMoneyMadeEdited(): void {
  window.localStorage.setItem(MONEY_MADE_EDITED_KEY, "1");
}

/** The split page saved a Money made that the learner did not type. */
export function markBudgetMoneyMadeAuto(): void {
  window.localStorage.setItem(MONEY_MADE_AUTO_KEY, "1");
}

/**
 * The Money made the learner entered and saved on Set your own split, if any.
 * Null when nothing is saved, or when the saved value is only the old "100"
 * default that earlier builds wrote as soon as the page opened.
 */
export function savedLearnerMoneyMade(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(MONEY_MADE_KEY);
    if (stored == null) return null;
    if (window.localStorage.getItem(MONEY_MADE_EDITED_KEY) === "1") return stored;
    if (window.localStorage.getItem(MONEY_MADE_AUTO_KEY) === "1") return null;
    if (!/^\d{1,5}$/.test(stored)) return null;
    return stored === "100" ? null : stored;
  } catch {
    return null;
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function findAnswer<T>(
  answers: LaunchpadAnswers,
  preferredKey: string,
  parse: (value: unknown) => T | null,
): T | null {
  const preferred = parse(answers[preferredKey]);
  if (preferred) return preferred;
  for (const [key, value] of Object.entries(answers)) {
    if (key === preferredKey) continue;
    const parsed = parse(value);
    if (parsed) return parsed;
  }
  return null;
}

/** Whole dollars for the Money made box (digits only, up to 5), or null when not positive. */
function moneyMadeDigits(amount: number): string | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return String(Math.min(99999, Math.round(amount)));
}

/**
 * Level 5 money to start Money made with.
 * Product kits: the "Money you have" figure on Check your sales total,
 * (cash in jar - starting change) + digital payments from Log your sales.
 * If Check your sales total is not saved yet, the Log your sales total.
 * Service kits (no product sales screens): the total paid across the jobs
 * recorded in Level 5 "Record the job".
 * Null when none of these has a positive amount.
 */
export function level5MoneyMade(answers: LaunchpadAnswers | undefined): string | null {
  if (!answers) return null;
  const salesLog = findAnswer(answers, LEVEL5_SALES_LOG_KEY, parseProductSalesLogAnswer);
  const cashCheck = findAnswer(answers, LEVEL5_CASH_CHECK_KEY, parseProductCashCheckAnswer);
  if (cashCheck) {
    const digital = salesLog
      ? round2(salesLog.rows.reduce((sum, row) => sum + salesLogSplit(row).digitalPaid, 0))
      : (cashCheck.digitalPayments ?? 0);
    const collected = round2(round2(cashCheck.cashInJar - cashCheck.startingChange) + digital);
    const digits = moneyMadeDigits(collected);
    if (digits) return digits;
  }
  if (salesLog) {
    const digits = moneyMadeDigits(salesLog.totalPaid);
    if (digits) return digits;
  }
  const recorded = findAnswer(answers, LEVEL5_RECORD_JOB_KEY, parseRecordJobAnswer);
  if (recorded && !salesLog && !cashCheck) {
    return moneyMadeDigits(recorded.jobs.reduce((sum, job) => sum + job.paid, 0));
  }
  return null;
}

/**
 * Money made shown when Set your own split opens. A value the learner saved
 * there always wins. Otherwise the Level 5 amount, otherwise blank.
 */
export function initialBudgetMoneyMade(answers: LaunchpadAnswers | undefined): { value: string; learnerSaved: boolean } {
  const saved = savedLearnerMoneyMade();
  if (saved != null) return { value: saved, learnerSaved: true };
  return { value: level5MoneyMade(answers) ?? "", learnerSaved: false };
}

/**
 * Giving is the Module 1 percent when it is above 0, otherwise 5.
 * Emergencies, Pay yourself, and Grow your business stay 15, 40, and 40.
 * The four numbers do not have to add up to 100.
 */
export function budgetPercents(givingPercent: number | null): number[] {
  const giving = givingPercent != null && Number.isFinite(givingPercent) && givingPercent > 0 ? givingPercent : GIVING_BASE;
  return [giving, 15, PAY_BASE, 40];
}

/** Module 1 "Support a cause" percent, when the learner stored one above 0. */
export function storedGivingPercent(floors: readonly LaunchpadFloor[], answers: LaunchpadAnswers | undefined): number | null {
  for (const floor of floors) {
    for (const silver of floor.silvers) {
      const vision = silver.wrapUp?.type === "identity-wrap-up" ? silver.wrapUp.vision : undefined;
      if (!vision) continue;
      const raw = fieldsOf(answers, vision.causeGoalKey)?.values[vision.causePercentField];
      const pct = typeof raw === "number" ? raw : Number(String(raw ?? "").trim());
      if (Number.isFinite(pct) && pct > 0) return pct;
    }
  }
  return null;
}

/**
 * Whole dollars. Each jar is Money made times that jar's percent, divided by
 * 100. Largest-remainder rounding: every jar is rounded down, then the dollars
 * left over go one at a time to the jars with the biggest leftover cents
 * (first jar wins a tie). The jars always add up to Money made times the total
 * percent, rounded, so with percents summing to 100 they add up to Money made.
 */
export function splitDollars(total: number, percents: readonly number[]): number[] {
  const amount = Math.max(0, Math.floor(Number.isFinite(total) ? total : 0));
  const shares = percents.map((percent) => {
    const share = (amount * (Number.isFinite(percent) ? Math.max(0, percent) : 0)) / 100;
    return Number.isFinite(share) ? share : 0;
  });
  const floors = shares.map((share) => Math.floor(share));
  const target = Math.round(shares.reduce((sum, share) => sum + share, 0));
  let left = target - floors.reduce((sum, value) => sum + value, 0);
  const order = shares
    .map((share, index) => ({ index, rest: share - Math.floor(share) }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    floors[index] = (floors[index] ?? 0) + 1;
    left -= 1;
  }
  return floors;
}

/** Digits only. An empty field calculates from 100. Zero stays zero. */
export function earnedAmount(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 100;
  return Math.min(99999, Number.parseInt(digits, 10));
}

export function earnedDigits(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 5);
}
