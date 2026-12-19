import { describe, expect, it } from "vitest";
import {
  BETA_BIRTH_YEAR_REQUIRED_ERROR,
  BETA_PARENT_BIRTH_YEAR_REQUIRED_ERROR,
  betaLearnerInviteFieldErrors,
  betaLearnerProfileFieldErrors,
  parseBetaBirthYear,
  validateBetaHouseholdInput,
  validateBetaLearnerInviteInput,
} from "@/lib/onboarding/beta-household-input";

const YEAR = new Date().getFullYear();

describe("beta save birth year", () => {
  it("accepts a conservative learner year and rejects a missing one", () => {
    expect(parseBetaBirthYear(YEAR - 12 - 1)).toBe(YEAR - 12 - 1);
    expect(parseBetaBirthYear("")).toBeNull();
    expect(parseBetaBirthYear(undefined)).toBeNull();
  });

  it("asks the parent path for the learner birth year", () => {
    expect(
      betaLearnerProfileFieldErrors({
        childUsername: "kidstar",
        childPassword: "learner1",
        cohort: "explorer",
        birthYearMessage: BETA_PARENT_BIRTH_YEAR_REQUIRED_ERROR,
      }).birthYear,
    ).toBe(BETA_PARENT_BIRTH_YEAR_REQUIRED_ERROR);
  });

  it("asks the learner path for a birth year", () => {
    expect(
      betaLearnerInviteFieldErrors({
        parentEmail: "parent@example.com",
        childUsername: "kidstar",
        childPassword: "learner1",
        cohort: "pathfinder",
      }).birthYear,
    ).toBe(BETA_BIRTH_YEAR_REQUIRED_ERROR);
  });

  it("keeps the year on the validated save payloads", () => {
    const birthYear = YEAR - 16 - 1;
    expect(
      validateBetaHouseholdInput({
        parentEmail: "parent@example.com",
        parentPassword: "parentpass1",
        termsAccepted: true,
        childUsername: "kidstar",
        childPassword: "learner1",
        cohort: "pathfinder",
        birthYear,
      }),
    ).toMatchObject({ ok: true, value: { birthYear } });
    expect(
      validateBetaLearnerInviteInput({
        parentEmail: "parent@example.com",
        childUsername: "kidstar",
        childPassword: "learner1",
        cohort: "pathfinder",
        birthYear,
      }),
    ).toMatchObject({ ok: true, value: { birthYear } });
  });
});
