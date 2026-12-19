import {
  ADULT_PASSWORD_MIN_LENGTH,
  LEARNER_PASSWORD_MIN_LENGTH,
  newPasswordLengthError,
} from "@/lib/auth/password-policy";
import {
  parseMasteryCohort,
  type MasteryCohort,
} from "@/lib/dashboard/mastery-cohort";
import {
  isReservedGuestUsername,
  RESERVED_GUEST_USERNAME_ERROR,
} from "@/lib/onboarding/reserved-guest-username";
import { BETA_TERMS_REQUIRED_ERROR } from "@/lib/legal/beta-terms";
import { normalizeEmailAddress } from "@/lib/validation/email";
import { decideLearnerAge } from "@/lib/onboarding/signup-age-check";

const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{2,20}$/;

export const BETA_USERNAME_PATTERN_ERROR =
  "Use 2 to 20 letters, numbers, underscores, or hyphens only.";

export const BETA_PARENT_EMAIL_TAKEN_ERROR =
  "An account already exists for this email. Sign in, then add or link a profile from Settings.";

export const BETA_PARENT_ALREADY_HAS_LEARNER_ERROR =
  "This email already has a learner profile. Sign in with that learner username.";

export const BETA_SAVE_IN_PROGRESS_LOGIN_ERROR =
  "Sign out of this login before saving a new learner profile.";

export const BETA_SAVE_NOTHING_KEPT_ERROR =
  "We could not finish saving. Nothing was kept, so you can try again.";

export const BETA_SAVE_RETRY_PARENT_ERROR =
  "We saved the parent login but not the learner profile. Submit this form again with the same parent password to finish.";

export type BetaHouseholdField =
  | "email"
  | "parentPassword"
  | "terms"
  | "childUsername"
  | "childPassword"
  | "cohort"
  | "birthYear";

export type BetaLearnerInviteField =
  | "email"
  | "childUsername"
  | "childPassword"
  | "cohort"
  | "birthYear";

export const BETA_BIRTH_YEAR_REQUIRED_ERROR = "Choose the year you were born.";
export const BETA_PARENT_BIRTH_YEAR_REQUIRED_ERROR =
  "Choose the year your learner was born.";
export const BETA_PARENT_BIRTH_YEAR_PROMPT = "What year was your learner born?";

export function parseBetaBirthYear(value: unknown): number | null {
  const year = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(year)) return null;
  return decideLearnerAge(year) ? year : null;
}

function birthYearError(
  value: unknown,
  message: string,
): string | undefined {
  return parseBetaBirthYear(value) == null ? message : undefined;
}

export type ValidatedBetaHousehold = {
  parentEmail: string;
  parentPassword: string;
  childUsername: string;
  childPassword: string;
  cohort: MasteryCohort;
  birthYear: number;
  termsAccepted: true;
};

export function betaHouseholdFieldErrors(input: {
  parentEmail?: string;
  parentPassword?: string;
  termsAccepted?: boolean;
  childUsername?: string;
  childPassword?: string;
  cohort?: string | null;
  birthYear?: number | string | null;
}): Partial<Record<BetaHouseholdField, string>> {
  const errors: Partial<Record<BetaHouseholdField, string>> = {};

  if (!normalizeEmailAddress(input.parentEmail)) {
    errors.email = "Please enter a valid email address.";
  }

  const parentPassword = input.parentPassword ?? "";
  if (!parentPassword) {
    errors.parentPassword = "Create a password for the parent login.";
  } else {
    const tooShort = newPasswordLengthError(parentPassword, ADULT_PASSWORD_MIN_LENGTH);
    if (tooShort) errors.parentPassword = tooShort;
  }

  if (input.termsAccepted !== true) {
    errors.terms = BETA_TERMS_REQUIRED_ERROR;
  }

  const username = input.childUsername?.trim() ?? "";
  if (!username) {
    errors.childUsername = "Pick a username for your learner.";
  } else if (!USERNAME_PATTERN.test(username)) {
    errors.childUsername = BETA_USERNAME_PATTERN_ERROR;
  } else if (isReservedGuestUsername(username)) {
    errors.childUsername = RESERVED_GUEST_USERNAME_ERROR;
  }

  const childPassword = input.childPassword ?? "";
  if (!childPassword) {
    errors.childPassword = "Create a password for the learner.";
  } else {
    const tooShort = newPasswordLengthError(
      childPassword,
      LEARNER_PASSWORD_MIN_LENGTH,
    );
    if (tooShort) errors.childPassword = tooShort;
  }

  if (!parseMasteryCohort(input.cohort)) {
    errors.cohort = "Pick a learning track.";
  }

  const yearError = birthYearError(
    input.birthYear,
    BETA_PARENT_BIRTH_YEAR_REQUIRED_ERROR,
  );
  if (yearError) errors.birthYear = yearError;

  return errors;
}

export function betaParentAdultFieldErrors(input: {
  parentEmail?: string;
  parentPassword?: string;
  termsAccepted?: boolean;
}): Partial<Record<"email" | "parentPassword" | "terms", string>> {
  const errors: Partial<Record<"email" | "parentPassword" | "terms", string>> = {};

  if (!normalizeEmailAddress(input.parentEmail)) {
    errors.email = "Please enter a valid email address.";
  }

  const parentPassword = input.parentPassword ?? "";
  if (!parentPassword) {
    errors.parentPassword = "Create a password for the parent login.";
  } else {
    const tooShort = newPasswordLengthError(parentPassword, ADULT_PASSWORD_MIN_LENGTH);
    if (tooShort) errors.parentPassword = tooShort;
  }

  if (input.termsAccepted !== true) {
    errors.terms = BETA_TERMS_REQUIRED_ERROR;
  }

  return errors;
}

export function betaLearnerProfileFieldErrors(input: {
  childUsername?: string;
  childPassword?: string;
  cohort?: string | null;
  birthYear?: number | string | null;
  birthYearMessage?: string;
}): Partial<Record<"childUsername" | "childPassword" | "cohort" | "birthYear", string>> {
  const errors: Partial<
    Record<"childUsername" | "childPassword" | "cohort" | "birthYear", string>
  > = {};

  const username = input.childUsername?.trim() ?? "";
  if (!username) {
    errors.childUsername = "Pick a username for your learner.";
  } else if (!USERNAME_PATTERN.test(username)) {
    errors.childUsername = BETA_USERNAME_PATTERN_ERROR;
  } else if (isReservedGuestUsername(username)) {
    errors.childUsername = RESERVED_GUEST_USERNAME_ERROR;
  }

  const childPassword = input.childPassword ?? "";
  if (!childPassword) {
    errors.childPassword = "Create a password for the learner.";
  } else {
    const tooShort = newPasswordLengthError(
      childPassword,
      LEARNER_PASSWORD_MIN_LENGTH,
    );
    if (tooShort) errors.childPassword = tooShort;
  }

  if (!parseMasteryCohort(input.cohort)) {
    errors.cohort = "Pick a learning track.";
  }

  const yearError = birthYearError(
    input.birthYear,
    input.birthYearMessage ?? BETA_BIRTH_YEAR_REQUIRED_ERROR,
  );
  if (yearError) errors.birthYear = yearError;

  return errors;
}

export function betaLearnerInviteFieldErrors(input: {
  parentEmail?: string;
  childUsername?: string;
  childPassword?: string;
  cohort?: string | null;
  birthYear?: number | string | null;
}): Partial<Record<BetaLearnerInviteField, string>> {
  const errors: Partial<Record<BetaLearnerInviteField, string>> = {
    ...betaLearnerProfileFieldErrors(input),
  };
  if (!normalizeEmailAddress(input.parentEmail)) {
    errors.email = "Please enter a valid email address.";
  }
  return errors;
}

export function validateBetaLearnerInviteInput(input: {
  parentEmail?: string;
  childUsername?: string;
  childPassword?: string;
  cohort?: string | null;
  birthYear?: number | string | null;
}):
  | {
      ok: true;
      value: {
        parentEmail: string;
        childUsername: string;
        childPassword: string;
        cohort: MasteryCohort;
        birthYear: number;
      };
    }
  | { ok: false; error: string } {
  const errors = betaLearnerInviteFieldErrors(input);
  const first = (
    ["childUsername", "childPassword", "cohort", "birthYear", "email"] as const
  )
    .map((field) => errors[field])
    .find(Boolean);
  if (first) return { ok: false, error: first };

  const cohort = parseMasteryCohort(input.cohort);
  const parentEmail = normalizeEmailAddress(input.parentEmail);
  const birthYear = parseBetaBirthYear(input.birthYear);
  if (!cohort || !parentEmail || birthYear == null) {
    return { ok: false, error: "Check the form and try again." };
  }

  return {
    ok: true,
    value: {
      parentEmail,
      childUsername: input.childUsername?.trim() ?? "",
      childPassword: input.childPassword ?? "",
      cohort,
      birthYear,
    },
  };
}

export function validateBetaHouseholdInput(input: {
  parentEmail?: string;
  parentPassword?: string;
  termsAccepted?: boolean;
  childUsername?: string;
  childPassword?: string;
  cohort?: string | null;
  birthYear?: number | string | null;
}): { ok: true; value: ValidatedBetaHousehold } | { ok: false; error: string } {
  const errors = betaHouseholdFieldErrors(input);
  const first = (
    ["email", "parentPassword", "terms", "childUsername", "childPassword", "cohort", "birthYear"] as const
  ).map((field) => errors[field]).find(Boolean);
  if (first) return { ok: false, error: first };

  const cohort = parseMasteryCohort(input.cohort);
  const parentEmail = normalizeEmailAddress(input.parentEmail);
  const birthYear = parseBetaBirthYear(input.birthYear);
  if (!cohort || !parentEmail || birthYear == null) {
    return { ok: false, error: "Check the form and try again." };
  }

  return {
    ok: true,
    value: {
      parentEmail,
      parentPassword: input.parentPassword ?? "",
      childUsername: input.childUsername?.trim() ?? "",
      childPassword: input.childPassword ?? "",
      cohort,
      birthYear,
      termsAccepted: true,
    },
  };
}

export function learnerReadySignInError(username: string): string {
  const name = username.trim() || "your learner";
  return `Your learner profile is ready. Sign in as ${name} to keep playing.`;
}
