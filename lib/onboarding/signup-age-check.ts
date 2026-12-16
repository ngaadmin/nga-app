import {
  getConservativeAgeFromBirthYear,
  getMasteryCohortFromAge,
  masteryCohortLabel,
  type MasteryCohort,
  type RegisteredAccountStatus,
} from "@/lib/dashboard/mastery-cohort";
import {
  accessForAgeBucket,
  ageBucketForBirthYear,
  ageBucketFromConservativeAge,
  type AgeBucket,
} from "@/lib/onboarding/age-bucket";

/**
 * Learner self sign-up only. Guest play, teachers, class seats, and
 * parent-added profiles do not ask for a birth year.
 */
export type AgeCheckAudience = "learner" | "guest" | "teacher" | "class-seat";

export const BIRTH_YEAR_PROMPT = "What year were you born?";
export const BIRTH_YEAR_HELPER =
  "We only use this to check if a parent needs to approve. We don't store it.";

/**
 * The stored flag is only under 16 versus 16 and over, so it cannot hide a
 * marketing box for 16-17 while showing it for 18+. The teen box stays off
 * for every learner. Newsletters stay on the parent account.
 */
export const LEARNER_MARKETING_CHECKBOX_VISIBLE = false;

export function collectsBirthYear(audience: AgeCheckAudience): boolean {
  return audience === "learner";
}

export function ageTrackFitMessage(track: MasteryCohort): string {
  return `Based on your age, ${masteryCohortLabel(track)} is the right fit`;
}

export type LearnerAgeDecision = {
  age: number;
  /** Age-band suggestion. Never overwrite the track the learner picked. */
  suggestedCohort: MasteryCohort;
  /** The stored rule. Cohort is not part of it. */
  ageBucket: AgeBucket;
  /** True only for under_13. Derived from the bucket, not a second cutoff. */
  parentApprovalRequired: boolean;
};

/**
 * Age = current year − birth year − 1. The year itself is not returned for storage.
 */
export function decideLearnerAge(
  birthYear: number,
  referenceYear = new Date().getFullYear(),
): LearnerAgeDecision | null {
  if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > referenceYear) {
    return null;
  }
  const age = getConservativeAgeFromBirthYear(birthYear, referenceYear);
  const ageBucket = ageBucketFromConservativeAge(age);
  return {
    age,
    suggestedCohort: getMasteryCohortFromAge(age),
    ageBucket,
    parentApprovalRequired: accessForAgeBucket(ageBucket).requiresParentAtSignup,
  };
}

/** Profile columns for the age check. The birth year and the age are not keys. */
export function learnerAgeColumns(input: {
  birthYear: number;
  checkedAt: string;
  referenceYear?: number;
}): {
  age_bucket: AgeBucket;
  parent_approval_required: boolean;
  age_checked_at: string;
} | null {
  const bucket = ageBucketForBirthYear(input.birthYear, input.referenceYear);
  if (!bucket) return null;
  return {
    age_bucket: bucket,
    parent_approval_required: accessForAgeBucket(bucket).requiresParentAtSignup,
    age_checked_at: input.checkedAt,
  };
}

/** Profile write for a signup audience. Birth year is never a key. */
export function profileColumnsForAudience(input: {
  audience: AgeCheckAudience;
  birthYear: number;
  checkedAt: string;
  referenceYear?: number;
}): Record<string, unknown> | null {
  if (!collectsBirthYear(input.audience)) return null;
  return learnerAgeColumns({
    birthYear: input.birthYear,
    checkedAt: input.checkedAt,
    referenceYear: input.referenceYear,
  });
}

export function payloadStoresBirthYear(payload: unknown): boolean {
  const serialized = JSON.stringify(payload);
  return /birth[_ ]?year/i.test(serialized);
}

/**
 * Learner self sign-up never stores a marketing opt-in. The request flag is
 * ignored so an under-18 cannot turn it on, including 16-17 where the stored
 * age flag is only "16 and over".
 */
export function learnerMarketingOptIn(requested?: boolean): false {
  if (requested === true) return false;
  return false;
}

export type LearnerSignupPlan = {
  cohort: MasteryCohort;
  ageBucket: AgeBucket;
  parentApprovalRequired: boolean;
  accountStatus: RegisteredAccountStatus;
  requiresLearnerEmail: boolean;
  requiresParentEmail: boolean;
  /** VPC approval email. Never a parent-dashboard invite. */
  sendParentConsentEmail: boolean;
  /** Welcome mail for an account that starts active. The track does not decide this. */
  sendLearnerWelcomeEmail: boolean;
  marketingOptIn: false;
};

/**
 * The age bucket decides consent at sign-up. The picked track is only a label.
 * under_13: pending parent approval, whatever track they picked.
 * teen_13_17 and adult_18_plus: active, no parent email at sign-up.
 */
/**
 * Once this sign-up session has taken the under-13 path, a later birth year
 * cannot switch it off parent approval.
 */
export function signupRequiresParentApproval(input: {
  birthYear: number | null;
  under16PathReached: boolean;
  referenceYear?: number;
}): boolean {
  if (input.under16PathReached) return true;
  if (input.birthYear == null) return false;
  return (
    decideLearnerAge(input.birthYear, input.referenceYear)?.parentApprovalRequired ===
    true
  );
}

export function planLearnerSignup(input: {
  pickedCohort: MasteryCohort;
  birthYear: number;
  referenceYear?: number;
  requestedMarketingOptIn?: boolean;
  /** Sticky for this sign-up session after the under-16 path was reached. */
  under16PathReached?: boolean;
}): LearnerSignupPlan | null {
  const fromYear = ageBucketForBirthYear(input.birthYear, input.referenceYear);
  if (!fromYear) return null;
  const ageBucket = input.under16PathReached === true ? "under_13" : fromYear;
  const access = accessForAgeBucket(ageBucket);
  return {
    cohort: input.pickedCohort,
    ageBucket,
    parentApprovalRequired: access.requiresParentAtSignup,
    accountStatus: access.accountStartsPending ? "PENDING_CONSENT" : "ACTIVE",
    requiresLearnerEmail: access.requiresLearnerEmail,
    requiresParentEmail: access.requiresParentAtSignup,
    sendParentConsentEmail: access.requiresParentAtSignup,
    sendLearnerWelcomeEmail: !access.accountStartsPending,
    marketingOptIn: learnerMarketingOptIn(input.requestedMarketingOptIn),
  };
}
