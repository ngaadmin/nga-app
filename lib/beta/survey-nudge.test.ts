// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY,
  BETA_SURVEY_STARTED_KEY,
  BETA_SURVEY_SUBMITTED_KEY,
  hasBetaSurveyStarted,
  hasBetaSurveySubmitted,
  hasIdleSurveyNudgeBeenShown,
  isIdleSurveyNudgeExcludedPath,
  isIdleSurveyNudgeSuppressed,
  markBetaSurveyStarted,
  markBetaSurveySubmitted,
  markIdleSurveyNudgeShown,
} from "@/lib/beta/survey-nudge";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
});

describe("idle survey nudge storage", () => {
  it("starts unset and suppresses after shown, started, or submitted", () => {
    expect(isIdleSurveyNudgeSuppressed()).toBe(false);
    markIdleSurveyNudgeShown();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBe("1");
    expect(hasIdleSurveyNudgeBeenShown()).toBe(true);
    expect(isIdleSurveyNudgeSuppressed()).toBe(true);

    window.localStorage.clear();
    markBetaSurveyStarted();
    expect(window.localStorage.getItem(BETA_SURVEY_STARTED_KEY)).toBe("1");
    expect(hasBetaSurveyStarted()).toBe(true);
    expect(isIdleSurveyNudgeSuppressed()).toBe(true);

    window.localStorage.clear();
    markBetaSurveySubmitted();
    expect(window.localStorage.getItem(BETA_SURVEY_SUBMITTED_KEY)).toBe("1");
    expect(window.localStorage.getItem(BETA_SURVEY_STARTED_KEY)).toBe("1");
    expect(hasBetaSurveySubmitted()).toBe(true);
    expect(isIdleSurveyNudgeSuppressed()).toBe(true);
  });
});

describe("idle survey nudge routes", () => {
  it("allows exploring routes and suppresses login, onboarding, and survey pages", () => {
    for (const path of [
      "/dashboard",
      "/dashboard/academy",
      "/dashboard/academy/lesson/4",
      "/dashboard/launchpad",
      "/dashboard/vault",
      "/dashboard/parent",
    ]) {
      expect(isIdleSurveyNudgeExcludedPath(path), path).toBe(false);
    }

    for (const path of [
      "/",
      "/login",
      "/login/reset",
      "/signup",
      "/signup/parent",
      "/onboarding",
      "/onboarding/start",
      "/onboarding/sign-in",
      "/onboarding/sign-up",
      "/onboarding/sign-up/pending",
      "/onboarding/parent-consent",
      "/onboarding/verify-parent-email",
      "/parent-approval",
      "/parent-approval/launchpad",
      "/beta/start",
      "/beta/start/",
      "/beta/start?step=2",
      "/beta/survey",
      "/beta/survey/",
      "/beta/survey?done=1",
      "/beta/survey/thanks",
    ]) {
      expect(isIdleSurveyNudgeExcludedPath(path), path).toBe(true);
    }
  });
});
