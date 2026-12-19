import "server-only";

import { LEARNER_PASSWORD_TOO_SHORT_ERROR } from "@/lib/auth/password-policy";
import {
  parseMasteryCohort,
  type MasteryCohort,
} from "@/lib/dashboard/mastery-cohort";
import {
  BETA_PARENT_BIRTH_YEAR_REQUIRED_ERROR,
  BETA_USERNAME_PATTERN_ERROR,
} from "@/lib/onboarding/beta-household-input";
import {
  isReservedGuestUsername,
  RESERVED_GUEST_USERNAME_ERROR,
} from "@/lib/onboarding/reserved-guest-username";
import { createAdminClient } from "@/lib/supabase/admin";
import { learnerAgeColumns } from "@/lib/onboarding/signup-age-check";
import type { AgeBucket } from "@/lib/onboarding/age-bucket";

/** Non-PII Auth email. Same domain as parent-added learners in create-supabase-account. */
const LINKED_AUTH_EMAIL_DOMAIN = "users.nextgenachievers.invalid";

const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{2,20}$/;
const MIN_PASSWORD_LENGTH = 6;

type Admin = ReturnType<typeof createAdminClient>;

export type CreateLinkedChildResult =
  | {
      ok: true;
      userId: string;
      username: string;
      cohort: MasteryCohort;
      authEmail: string;
    }
  | { ok: false; error: string };

/**
 * Parent-added learner: placeholder Auth email, active profile, parent_child link.
 * Does not sign anyone in. The caller must already trust `parentId`.
 */
export async function createLinkedChildForParent(
  admin: Admin,
  input: {
    parentId: string;
    betaTester?: boolean;
    username: string;
    password: string;
    cohort: MasteryCohort;
    birthYear?: number;
  },
): Promise<CreateLinkedChildResult> {
  const parentId = input.parentId.trim();
  if (!parentId) {
    return { ok: false, error: "Sign in as a parent to add a linked profile." };
  }

  const username = input.username.trim();
  if (!USERNAME_PATTERN.test(username)) {
    return { ok: false, error: BETA_USERNAME_PATTERN_ERROR };
  }
  if (isReservedGuestUsername(username)) {
    return { ok: false, error: RESERVED_GUEST_USERNAME_ERROR };
  }

  const cohort = parseMasteryCohort(input.cohort);
  if (!cohort) {
    return { ok: false, error: "Pick a learning track for this learner." };
  }

  if (input.password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: LEARNER_PASSWORD_TOO_SHORT_ERROR };
  }

  const ageCheck =
    typeof input.birthYear === "number"
      ? learnerAgeColumns({
          birthYear: input.birthYear,
          checkedAt: new Date().toISOString(),
        })
      : null;
  if (typeof input.birthYear === "number" && !ageCheck) {
    return { ok: false, error: BETA_PARENT_BIRTH_YEAR_REQUIRED_ERROR };
  }

  let usernameTaken = false;
  try {
    usernameTaken = await isUsernameTaken(admin, username);
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not check that username. Please try again.",
    };
  }
  if (usernameTaken) {
    return {
      ok: false,
      error: "That username is already taken. Try adding a favorite number!",
    };
  }

  const authEmail = `linked+${crypto.randomUUID()}@${LINKED_AUTH_EMAIL_DOMAIN}`;
  const { data, error } = await admin.auth.admin.createUser({
    email: authEmail,
    password: input.password,
    email_confirm: true,
    user_metadata: { username, cohort },
  });

  if (error || !data.user) {
    return {
      ok: false,
      error: error?.message || "Could not create the learner account.",
    };
  }

  const userId = data.user.id;
  const profileSaved = await saveLinkedChildProfile(admin, {
    userId,
    username,
    cohort,
    betaTester: input.betaTester,
    ageCheck,
  });
  if (!profileSaved.ok) {
    await admin.auth.admin.deleteUser(userId);
    return profileSaved;
  }

  const linked = await linkParentChild(admin, parentId, userId);
  if (!linked.ok) {
    await admin.auth.admin.deleteUser(userId);
    return linked;
  }

  return { ok: true, userId, username, cohort, authEmail };
}

async function isUsernameTaken(admin: Admin, username: string): Promise<boolean> {
  const { data, error } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
}

async function saveLinkedChildProfile(
  admin: Admin,
  input: {
    userId: string;
    username: string;
    cohort: MasteryCohort;
    betaTester?: boolean;
    ageCheck?: {
      age_bucket: AgeBucket;
      parent_approval_required: boolean;
      age_checked_at: string;
    } | null;
  },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const payload = {
    username: input.username,
    curriculum_cohort: input.cohort,
    account_role: "child",
    account_status: "active",
    marketing_opt_in: false,
    consent_approved_at: new Date().toISOString(),
    ...(input.betaTester ? { beta_tester: true } : {}),
    ...(input.ageCheck
      ? {
          // Parent already created this login, so sign-up consent is done.
          // Level 4 still reads age_bucket: under 18 waits for a parent OK.
          parent_approval_required: false,
          age_bucket: input.ageCheck.age_bucket,
          age_checked_at: input.ageCheck.age_checked_at,
        }
      : {}),
  };

  const { data: updated, error: updateError } = await admin
    .from("profiles")
    .update(payload)
    .eq("id", input.userId)
    .select("id, username, account_status")
    .maybeSingle();

  if (updateError) {
    return {
      ok: false,
      error: updateError.message || "Could not save the profile. Please try again.",
    };
  }
  if (
    updated?.id === input.userId &&
    typeof updated.username === "string" &&
    updated.username.trim().toLowerCase() === input.username.trim().toLowerCase()
  ) {
    return { ok: true };
  }

  const { data: inserted, error: insertError } = await admin
    .from("profiles")
    .insert({ id: input.userId, ...payload })
    .select("id")
    .maybeSingle();

  if (insertError || !inserted?.id) {
    return {
      ok: false,
      error: insertError?.message || "Could not save the profile. Please try again.",
    };
  }
  return { ok: true };
}

async function linkParentChild(
  admin: Admin,
  parentId: string,
  childId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await admin.from("parent_child").insert({
    parent_id: parentId,
    child_id: childId,
  });

  if (
    error &&
    error.code !== "23505" &&
    !/duplicate key|unique/i.test(error.message ?? "")
  ) {
    return {
      ok: false,
      error: error.message || "Could not link this learner to the parent account.",
    };
  }
  return { ok: true };
}
