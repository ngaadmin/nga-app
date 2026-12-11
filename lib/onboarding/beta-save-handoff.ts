import type { LearnerAccountSnapshot } from "@/lib/onboarding/learner-account";
import {
  readUserSession,
  type UserSession,
} from "@/lib/onboarding/guest-session";
import { applyLearnerAccountSnapshot } from "@/lib/onboarding/sync-registered-session";
import { finalizeRegisteredSignup } from "@/lib/onboarding/signup-finalize";

/**
 * Puts this browser on the new child's profile and folds guest coins,
 * lessons and badges into that profile. Refuses a parent session.
 */
export async function handoffBetaSaveToChild(input: {
  account: LearnerAccountSnapshot;
  childPassword: string;
}): Promise<UserSession> {
  if (input.account.accountRole !== "child") {
    throw new Error("The learner session did not open.");
  }

  const session = applyLearnerAccountSnapshot(input.account, {
    existing: readUserSession(),
    password: input.childPassword,
  });

  if (
    session.accountRole !== "child" ||
    session.accessMode !== "registered" ||
    session.supabaseUserId !== input.account.userId
  ) {
    throw new Error("The learner session did not open.");
  }

  return finalizeRegisteredSignup(session);
}
