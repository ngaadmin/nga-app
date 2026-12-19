"use server";

import "server-only";

import {
  isEmptyAccountProgress,
  parseAccountProgressPayload,
} from "@/lib/dashboard/account-progress";
import type { MasteryCohort } from "@/lib/dashboard/mastery-cohort";
import { LEARNER_PASSWORD_MIN_LENGTH } from "@/lib/auth/password-policy";
import {
  BETA_SAVE_IN_PROGRESS_LOGIN_ERROR,
  BETA_SAVE_NOTHING_KEPT_ERROR,
  learnerReadySignInError,
  validateBetaLearnerInviteInput,
} from "@/lib/onboarding/beta-household-input";
import { issueGuardianSignupEmail } from "@/lib/onboarding/issue-guardian-signup-email";
import type { LearnerAccountSnapshot } from "@/lib/onboarding/learner-account";
import { saveLearnerProgressForUser } from "@/lib/onboarding/learner-progress";
import {
  isReservedGuestUsername,
  RESERVED_GUEST_USERNAME_ERROR,
} from "@/lib/onboarding/reserved-guest-username";
import { issueSignupParentEmailVerification } from "@/lib/parent-email/actions";
import { learnerAgeColumns } from "@/lib/onboarding/signup-age-check";
import type { AgeBucket } from "@/lib/onboarding/age-bucket";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Admin = ReturnType<typeof createAdminClient>;

const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{2,20}$/;
const EXPLORER_AUTH_EMAIL_DOMAIN = "users.nextgenachievers.invalid";

export type SaveBetaLearnerInviteInput = {
  parentEmail: string;
  childUsername: string;
  childPassword: string;
  cohort: string;
  birthYear: number;
  progress?: unknown;
};

export type SaveBetaLearnerInviteResult =
  | {
      success: true;
      account: LearnerAccountSnapshot;
      progressSaved: boolean;
    }
  | { success: false; error: string };

/**
 * Learner-first beta save: create the child, email the parent an invite,
 * and keep the browser on the learner profile. No parent password is collected.
 */
export async function saveBetaLearnerInvite(
  input: SaveBetaLearnerInviteInput,
): Promise<SaveBetaLearnerInviteResult> {
  const validated = validateBetaLearnerInviteInput(input);
  if (!validated.ok) {
    return { success: false, error: validated.error };
  }
  const value = validated.value;

  let admin: Admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Supabase admin client is not configured.",
    };
  }

  if (await signedInAccountRole(admin)) {
    return { success: false, error: BETA_SAVE_IN_PROGRESS_LOGIN_ERROR };
  }

  const username = value.childUsername.trim();
  if (!USERNAME_PATTERN.test(username)) {
    return { success: false, error: "Use 2 to 20 letters, numbers, underscores, or hyphens only." };
  }
  if (isReservedGuestUsername(username)) {
    return { success: false, error: RESERVED_GUEST_USERNAME_ERROR };
  }
  if (value.childPassword.length < LEARNER_PASSWORD_MIN_LENGTH) {
    return { success: false, error: "Use at least 6 characters for your password." };
  }

  let createdUserId: string | null = null;
  try {
    if (await isUsernameTaken(admin, username)) {
      return {
        success: false,
        error: "That username is already taken. Try adding a favorite number!",
      };
    }

    const ageCheck = learnerAgeColumns({
      birthYear: value.birthYear,
      checkedAt: new Date().toISOString(),
    });
    if (!ageCheck) {
      return { success: false, error: "Choose the year you were born." };
    }
    const pending = ageCheck.age_bucket === "under_13";
    const created = await createPlaceholderChild(admin, {
      username,
      password: value.childPassword,
      cohort: value.cohort,
    });
    if (!created.ok) {
      return { success: false, error: created.error };
    }
    createdUserId = created.userId;

    const profileSaved = await saveInvitedChildProfile(admin, {
      userId: created.userId,
      username,
      cohort: value.cohort,
      pending,
      ageBucket: ageCheck.age_bucket,
      ageCheckedAt: ageCheck.age_checked_at,
      parentApprovalRequired: ageCheck.parent_approval_required,
    });
    if (!profileSaved.ok) {
      await admin.auth.admin.deleteUser(created.userId);
      createdUserId = null;
      return { success: false, error: profileSaved.error };
    }

    const invited = await issueGuardianSignupEmail({
      childId: created.userId,
      username,
      parentEmail: value.parentEmail,
      cohort: value.cohort,
      consent: pending ? "vpc" : undefined,
      inviteParent: true,
    });
    if (!invited.ok) {
      await admin.auth.admin.deleteUser(created.userId);
      createdUserId = null;
      return { success: false, error: invited.error };
    }

    try {
      await issueSignupParentEmailVerification(created.userId, value.parentEmail);
    } catch {
      // Verification mail must not undo a sent parent invite.
    }

    const signedIn = await signInAsChild(
      created.authEmail,
      value.childPassword,
      created.userId,
    );
    if (!signedIn) {
      return { success: false, error: learnerReadySignInError(username) };
    }

    await admin.from("profiles").update({ beta_tester: true }).eq("id", created.userId);

    const progressSaved = pending
      ? false
      : await writeChildProgress(created.userId, input.progress);

    const account: LearnerAccountSnapshot = {
      userId: created.userId,
      username,
      curriculumCohort: value.cohort,
      accountRole: "child",
      accountStatus: pending ? "pending_consent" : "active",
      consentApprovedAt: pending ? null : new Date().toISOString(),
      parentApprovalRequired: pending,
      parentEmail: value.parentEmail,
      learnerEmail: null,
    };

    createdUserId = null;
    return { success: true, account, progressSaved };
  } catch {
    if (createdUserId) {
      await admin.auth.admin.deleteUser(createdUserId);
    }
    await signOutLocal();
    return { success: false, error: BETA_SAVE_NOTHING_KEPT_ERROR };
  }
}

async function signedInAccountRole(admin: Admin): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    const userId = data.user?.id?.trim();
    if (!userId) return null;
    const { data: profile } = await admin
      .from("profiles")
      .select("account_role")
      .eq("id", userId)
      .maybeSingle();
    return typeof profile?.account_role === "string"
      ? profile.account_role
      : "signed-in";
  } catch {
    return null;
  }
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

async function createPlaceholderChild(
  admin: Admin,
  input: { username: string; password: string; cohort: MasteryCohort },
): Promise<
  { ok: true; userId: string; authEmail: string } | { ok: false; error: string }
> {
  const authEmail = `explorer+${crypto.randomUUID()}@${EXPLORER_AUTH_EMAIL_DOMAIN}`;
  const { data, error } = await admin.auth.admin.createUser({
    email: authEmail,
    password: input.password,
    email_confirm: true,
    user_metadata: { username: input.username, cohort: input.cohort },
  });
  if (error || !data.user) {
    return {
      ok: false,
      error: error?.message || "Could not create the learner account.",
    };
  }
  return { ok: true, userId: data.user.id, authEmail };
}

async function saveInvitedChildProfile(
  admin: Admin,
  input: {
    userId: string;
    username: string;
    cohort: MasteryCohort;
    pending: boolean;
    ageBucket: AgeBucket;
    ageCheckedAt: string;
    parentApprovalRequired: boolean;
  },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const payload = {
    username: input.username,
    curriculum_cohort: input.cohort,
    account_role: "child",
    account_status: input.pending ? "pending_consent" : "active",
    marketing_opt_in: false,
    beta_tester: true,
    parent_approval_required: input.parentApprovalRequired,
    age_bucket: input.ageBucket,
    age_checked_at: input.ageCheckedAt,
    ...(input.pending ? {} : { consent_approved_at: new Date().toISOString() }),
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
  if (updated?.id === input.userId) {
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
      error:
        insertError?.message || "Could not save the profile. Please try again.",
    };
  }
  return { ok: true };
}

async function signInAsChild(
  authEmail: string,
  password: string,
  expectedUserId: string,
): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: authEmail,
    password,
  });
  if (error || !data.user || data.user.id !== expectedUserId) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    return false;
  }
  return true;
}

async function signOutLocal(): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // No session to clear.
  }
}

async function writeChildProgress(childId: string, raw: unknown): Promise<boolean> {
  try {
    const parsed = parseAccountProgressPayload(raw);
    if (!parsed || isEmptyAccountProgress(parsed)) return true;
    const wrote = await saveLearnerProgressForUser(childId, parsed);
    return wrote.ok;
  } catch {
    return false;
  }
}
