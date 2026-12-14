import { getConservativeAgeFromBirthYear } from "@/lib/dashboard/mastery-cohort";

/**
 * The only age rule. It comes from the conservative age at sign-up
 * (current year − birth year − 1). The learning track is not an input.
 * The birth year is not stored. Gates read `profiles.age_bucket` or this helper.
 */
export const AGE_BUCKETS = ["under_13", "teen_13_17", "adult_18_plus"] as const;

export type AgeBucket = (typeof AGE_BUCKETS)[number];

export function parseAgeBucket(value: unknown): AgeBucket | null {
  if (value === "under_13" || value === "teen_13_17" || value === "adult_18_plus") {
    return value;
  }
  return null;
}

/** Bucket for a conservative age. 13 and 17 are teens. 18 is an adult. */
export function ageBucketFromConservativeAge(age: number): AgeBucket {
  if (age < 13) return "under_13";
  if (age < 18) return "teen_13_17";
  return "adult_18_plus";
}

/** Null when the year cannot be an age. Does not return the year. */
export function ageBucketForBirthYear(
  birthYear: number,
  referenceYear = new Date().getFullYear(),
): AgeBucket | null {
  if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > referenceYear) {
    return null;
  }
  return ageBucketFromConservativeAge(
    getConservativeAgeFromBirthYear(birthYear, referenceYear),
  );
}

export type AgeBucketAccess = {
  ageBucket: AgeBucket;
  /** Parent email and approval at sign-up. Under 13 only. */
  requiresParentAtSignup: boolean;
  /** Pending until a parent approves. Under 13 only. */
  accountStartsPending: boolean;
  /** Learner gives their own email. Teens and adults. */
  requiresLearnerEmail: boolean;
  /** Level 4 "Tell people about it" waits for a parent. Not adults. */
  level4ParentStop: boolean;
  /**
   * While still unapproved, Launchpad stops after this level.
   * Null means no extra cap. Under 13 only.
   */
  unapprovedLaunchpadLevelCap: number | null;
  /** Cloud progress stays off until a parent approves. Under 13 only. */
  blocksProgressUntilApproved: boolean;
};

export function accessForAgeBucket(bucket: AgeBucket): AgeBucketAccess {
  const under13 = bucket === "under_13";
  return {
    ageBucket: bucket,
    requiresParentAtSignup: under13,
    accountStartsPending: under13,
    requiresLearnerEmail: !under13,
    level4ParentStop: bucket !== "adult_18_plus",
    unapprovedLaunchpadLevelCap: under13 ? 2 : null,
    blocksProgressUntilApproved: under13,
  };
}

/**
 * Missing bucket is not an adult. Level 4 still asks for a parent.
 * It does not apply the under-13 level cap.
 */
export function level4ParentStopForBucket(bucket: AgeBucket | null | undefined): boolean {
  return bucket !== "adult_18_plus";
}

/**
 * Level 4 asks for a parent email whenever nobody is linked yet.
 * A linked parent waits on the Parent Hub. Adults never reach this stop.
 */
export function level4NeedsParentEmail(
  bucket: AgeBucket | null | undefined,
  hasLinkedParent: boolean,
): boolean {
  return !hasLinkedParent && bucket !== "adult_18_plus";
}

/** Only a teen can be marked adult by a parent. */
export function canMarkAgeBucketAdult(bucket: AgeBucket | null | undefined): boolean {
  return bucket === "teen_13_17";
}
