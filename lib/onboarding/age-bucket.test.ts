import { describe, expect, it } from "vitest";
import {
  accessForAgeBucket,
  ageBucketForBirthYear,
  ageBucketFromConservativeAge,
  canMarkAgeBucketAdult,
  level4NeedsParentEmail,
  level4ParentStopForBucket,
} from "@/lib/onboarding/age-bucket";
import { planLearnerSignup } from "@/lib/onboarding/signup-age-check";

const YEAR = 2026;

function birthYearForAge(age: number): number {
  return YEAR - age - 1;
}

describe("age buckets ignore the learning track", () => {
  it("puts a 12-year-old in under_13", () => {
    expect(ageBucketFromConservativeAge(12)).toBe("under_13");
    expect(ageBucketForBirthYear(birthYearForAge(12), YEAR)).toBe("under_13");
  });

  it("puts 13, 16 and 17 in teen_13_17", () => {
    for (const age of [13, 16, 17]) {
      expect(ageBucketFromConservativeAge(age)).toBe("teen_13_17");
    }
  });

  it("puts 18 in adult_18_plus", () => {
    expect(ageBucketFromConservativeAge(18)).toBe("adult_18_plus");
  });

  it("resolves a 16-year-old Explorer and a 13-year-old Maverick to teen_13_17", () => {
    const explorer = planLearnerSignup({
      pickedCohort: "explorer",
      birthYear: birthYearForAge(16),
      referenceYear: YEAR,
    });
    const maverick = planLearnerSignup({
      pickedCohort: "maverick",
      birthYear: birthYearForAge(13),
      referenceYear: YEAR,
    });
    expect(explorer?.ageBucket).toBe("teen_13_17");
    expect(maverick?.ageBucket).toBe("teen_13_17");
    expect(explorer?.cohort).toBe("explorer");
    expect(maverick?.cohort).toBe("maverick");
    expect(explorer?.requiresParentEmail).toBe(false);
    expect(maverick?.requiresParentEmail).toBe(false);
    expect(explorer?.accountStatus).toBe("ACTIVE");
    expect(maverick?.accountStatus).toBe("ACTIVE");
  });

  it("requires a parent at sign-up only for under_13", () => {
    const plan = planLearnerSignup({
      pickedCohort: "maverick",
      birthYear: birthYearForAge(12),
      referenceYear: YEAR,
    });
    expect(plan?.ageBucket).toBe("under_13");
    expect(plan?.requiresParentEmail).toBe(true);
    expect(plan?.accountStatus).toBe("PENDING_CONSENT");
    expect(accessForAgeBucket("under_13").unapprovedLaunchpadLevelCap).toBe(2);
    expect(accessForAgeBucket("under_13").blocksProgressUntilApproved).toBe(true);
  });
});

describe("Level 4 reads the bucket", () => {
  it("stops under_13, teens, and a missing bucket", () => {
    expect(level4ParentStopForBucket("under_13")).toBe(true);
    expect(level4ParentStopForBucket("teen_13_17")).toBe(true);
    expect(level4ParentStopForBucket(null)).toBe(true);
    expect(level4ParentStopForBucket(undefined)).toBe(true);
  });

  it("skips adults", () => {
    expect(level4ParentStopForBucket("adult_18_plus")).toBe(false);
  });

  it("asks for a parent email when nobody is linked", () => {
    expect(level4NeedsParentEmail("teen_13_17", false)).toBe(true);
    expect(level4NeedsParentEmail("under_13", false)).toBe(true);
    expect(level4NeedsParentEmail(null, false)).toBe(true);
    expect(level4NeedsParentEmail("teen_13_17", true)).toBe(false);
    expect(level4NeedsParentEmail("under_13", true)).toBe(false);
    expect(level4NeedsParentEmail(null, true)).toBe(false);
    expect(level4NeedsParentEmail("adult_18_plus", false)).toBe(false);
  });

  it("lets a parent mark only a teen as an adult", () => {
    expect(canMarkAgeBucketAdult("teen_13_17")).toBe(true);
    expect(canMarkAgeBucketAdult("under_13")).toBe(false);
    expect(canMarkAgeBucketAdult("adult_18_plus")).toBe(false);
    expect(canMarkAgeBucketAdult(null)).toBe(false);
  });
});
