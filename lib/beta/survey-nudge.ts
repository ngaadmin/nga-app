import { feedbackPathname } from "@/lib/feedback/feedback-rules";

/** Persist only after the banner is actually on screen. */
export const BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY = "nga_beta_idle_survey_nudge_shown";
export const BETA_SURVEY_STARTED_KEY = "nga_beta_survey_started";
export const BETA_SURVEY_SUBMITTED_KEY = "nga_beta_survey_submitted";

export const BETA_SURVEY_PATH = "/beta/survey" as const;
export const BETA_IDLE_SURVEY_NUDGE_MS = 300_000;

export const SURVEY_NUDGE_ACTIVITY_EVENTS = [
  "pointerdown",
  "touchstart",
  "keydown",
  "scroll",
] as const;

const EXCLUDED_PREFIXES = [
  "/beta/survey",
  "/beta/start",
  "/login",
  "/signup",
  "/onboarding",
  "/onboarding/parent-consent",
  "/onboarding/verify-parent-email",
  "/onboarding/sign-up/pending",
  "/parent-approval",
] as const;

function readFlag(key: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // Private mode and blocked storage should not crash the nudge.
  }
}

export function hasIdleSurveyNudgeBeenShown(): boolean {
  return readFlag(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY);
}

export function markIdleSurveyNudgeShown(): void {
  writeFlag(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY);
}

export function hasBetaSurveyStarted(): boolean {
  return readFlag(BETA_SURVEY_STARTED_KEY);
}

export function markBetaSurveyStarted(): void {
  writeFlag(BETA_SURVEY_STARTED_KEY);
}

export function hasBetaSurveySubmitted(): boolean {
  return readFlag(BETA_SURVEY_SUBMITTED_KEY);
}

export function markBetaSurveySubmitted(): void {
  writeFlag(BETA_SURVEY_SUBMITTED_KEY);
  writeFlag(BETA_SURVEY_STARTED_KEY);
}

/** Once shown, started, or submitted, the device never gets another nudge. */
export function isIdleSurveyNudgeSuppressed(): boolean {
  return (
    hasIdleSurveyNudgeBeenShown() || hasBetaSurveyStarted() || hasBetaSurveySubmitted()
  );
}

/**
 * This wrap-up nudge ships with the beta shell (Feedback pill + wrap-up survey).
 * The production app on `main` does not mount that shell.
 */
export function isBetaSurveyNudgeEnabled(): boolean {
  return true;
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** True on login, signup, onboarding, parent-approval, and the beta start/survey pages. */
export function isIdleSurveyNudgeExcludedPath(pathname: string): boolean {
  const path = feedbackPathname(pathname);
  if (!path) return true;
  if (path === "/") return true;
  return EXCLUDED_PREFIXES.some((prefix) => matchesPrefix(path, prefix));
}

export function isSurveyNudgeModalOpen(root: ParentNode = document): boolean {
  return Boolean(root.querySelector('[role="dialog"], [aria-modal="true"]'));
}

export function isDocumentHidden(): boolean {
  if (typeof document === "undefined") return true;
  return document.visibilityState === "hidden";
}
