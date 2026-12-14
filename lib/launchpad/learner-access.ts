import { parseAgeBucket } from "@/lib/onboarding/age-bucket";

/**
 * Who may enter the signed-in Launchpad.
 *
 * An active child may enter. An under_13 child still waiting for a parent
 * may enter Levels 1 and 2 only. Anyone else who is not an active child is
 * refused. A missing status fails closed. The learning track is not read.
 */

/** A signed-in learner. Parents, teachers, and guests are not learners. */
export function launchpadLearnerRoleAllowed(
  accountRole: string | null | undefined,
): boolean {
  return accountRole === "child";
}

export type LaunchpadEntry = {
  mayEnter: boolean;
  /** Set for an unapproved under_13 learner. Null means no extra cap. */
  levelCap: number | null;
};

export function launchpadEntryForProfile(input: {
  accountRole?: string | null;
  accountStatus?: string | null;
  ageBucket?: unknown;
}): LaunchpadEntry {
  if (!launchpadLearnerRoleAllowed(input.accountRole)) {
    return { mayEnter: false, levelCap: null };
  }
  const status = input.accountStatus?.trim().toLowerCase() ?? "";
  const bucket = parseAgeBucket(input.ageBucket);
  if (status === "active") return { mayEnter: true, levelCap: null };
  if (status === "pending_consent" && bucket === "under_13") {
    return { mayEnter: true, levelCap: 2 };
  }
  return { mayEnter: false, levelCap: null };
}

export function launchpadLearnerMayEnterProfile(input: {
  accountRole?: string | null;
  accountStatus?: string | null;
  ageBucket?: unknown;
}): boolean {
  return launchpadEntryForProfile(input).mayEnter;
}
