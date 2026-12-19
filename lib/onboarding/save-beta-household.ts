"use server";

import "server-only";

import {
  isEmptyAccountProgress,
  parseAccountProgressPayload,
} from "@/lib/dashboard/account-progress";
import { recordTermsAcceptance } from "@/lib/legal/record-terms-acceptance";
import { sendOnboardingEmail } from "@/lib/email/resend-client";
import {
  BETA_PARENT_ALREADY_HAS_LEARNER_ERROR,
  BETA_PARENT_EMAIL_TAKEN_ERROR,
  BETA_SAVE_IN_PROGRESS_LOGIN_ERROR,
  BETA_SAVE_NOTHING_KEPT_ERROR,
  BETA_SAVE_RETRY_PARENT_ERROR,
  learnerReadySignInError,
  validateBetaHouseholdInput,
} from "@/lib/onboarding/beta-household-input";
import { createLinkedChildForParent } from "@/lib/onboarding/create-linked-child";
import { learnerAgeColumns } from "@/lib/onboarding/signup-age-check";
import type { LearnerAccountSnapshot } from "@/lib/onboarding/learner-account";
import { saveLearnerProgressForUser } from "@/lib/onboarding/learner-progress";
import { findAuthUserIdByEmail } from "@/lib/onboarding/parent-master-lookup";
import { provisionParentMaster } from "@/lib/onboarding/provision-parent-master";
import { issueSignupParentEmailVerification } from "@/lib/parent-email/actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { MasteryCohort } from "@/lib/dashboard/mastery-cohort";

type Admin = ReturnType<typeof createAdminClient>;

export type SaveBetaHouseholdInput = {
  parentEmail: string;
  parentPassword: string;
  termsAccepted: boolean;
  childUsername: string;
  childPassword: string;
  cohort: string;
  birthYear: number;
  /** Guest Academy / coins payload. Written only onto the new child. */
  progress?: unknown;
};

export type SaveBetaHouseholdResult =
  | {
      success: true;
      account: LearnerAccountSnapshot;
      progressSaved: boolean;
    }
  | { success: false; error: string };

type LinkedChildRow = {
  userId: string;
  username: string;
  cohort: MasteryCohort | null;
};

/**
 * One-screen beta save: parent master + linked child, then the browser
 * session is the child. A parent session is never left in place.
 */
export async function saveBetaHousehold(
  input: SaveBetaHouseholdInput,
): Promise<SaveBetaHouseholdResult> {
  const validated = validateBetaHouseholdInput(input);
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

  const occupied = await signedInAccountRole(admin);
  if (occupied) {
    return { success: false, error: BETA_SAVE_IN_PROGRESS_LOGIN_ERROR };
  }

  let parentId: string;
  let parentUsername = "";
  let createdParentId: string | null = null;
  let rollbackParent = false;

  try {
    const existingParentId = await findAuthUserIdByEmail(value.parentEmail);
    if (existingParentId) {
      const passwordOk = await parentPasswordMatches(
        value.parentEmail,
        value.parentPassword,
      );
      if (!passwordOk) {
        return await fail(BETA_PARENT_EMAIL_TAKEN_ERROR);
      }
      const parentProfile = await loadProfile(admin, existingParentId);
      if (parentProfile?.accountRole !== "parent_master") {
        return await fail(BETA_PARENT_EMAIL_TAKEN_ERROR);
      }
      parentId = existingParentId;
      parentUsername = parentProfile.username;
    } else {
      const created = await provisionParentMaster({
        email: value.parentEmail,
        password: value.parentPassword,
        termsAccepted: true,
        marketingOptIn: false,
        betaTester: true,
      });
      if (!created.ok) {
        return await fail(created.error);
      }
      parentId = created.parentId;
      parentUsername = created.parentUsername;
      createdParentId = created.parentId;
      rollbackParent = true;
    }

    const children = await listLinkedChildren(admin, parentId);
    const sameUsername = children.find(
      (child) => child.username.toLowerCase() === value.childUsername.toLowerCase(),
    );

    let childUserId: string;
    let childUsername: string;
    let childCohort: MasteryCohort;
    let childAuthEmail: string;

    if (sameUsername) {
      const authEmail = await authEmailForUser(admin, sameUsername.userId);
      if (!authEmail) {
        return await fail(learnerReadySignInError(sameUsername.username));
      }
      childUserId = sameUsername.userId;
      childUsername = sameUsername.username;
      childCohort = sameUsername.cohort ?? value.cohort;
      childAuthEmail = authEmail;
      rollbackParent = false;
      const retryAge = learnerAgeColumns({
        birthYear: value.birthYear,
        checkedAt: new Date().toISOString(),
      });
      if (retryAge) {
        await admin
          .from("profiles")
          .update({
            age_bucket: retryAge.age_bucket,
            age_checked_at: retryAge.age_checked_at,
            parent_approval_required: false,
          })
          .eq("id", childUserId);
      }
    } else if (children.length > 0) {
      return await fail(BETA_PARENT_ALREADY_HAS_LEARNER_ERROR);
    } else {
      const createdChild = await createLinkedChildForParent(admin, {
        parentId,
        username: value.childUsername,
        password: value.childPassword,
        cohort: value.cohort,
        birthYear: value.birthYear,
        betaTester: true,
      });
      if (!createdChild.ok) {
        if (rollbackParent && createdParentId) {
          const removed = await deleteParent(admin, createdParentId);
          rollbackParent = false;
          createdParentId = null;
          if (!removed) {
            return await fail(BETA_SAVE_RETRY_PARENT_ERROR);
          }
        }
        return await fail(createdChild.error);
      }
      rollbackParent = false;
      childUserId = createdChild.userId;
      childUsername = createdChild.username;
      childCohort = createdChild.cohort;
      childAuthEmail = createdChild.authEmail;
    }

    if (!createdParentId) {
      const recorded = await recordTermsAcceptance(
        admin,
        parentId,
        new Date().toISOString(),
        { includeBetaTerms: true },
      );
      if (!recorded.ok) {
        return await fail(recorded.error);
      }
    }

    if (createdParentId) {
      try {
        await sendOnboardingEmail({
          type: "PARENT_WELCOME",
          recipientEmail: value.parentEmail,
          data: { username: parentUsername },
        });
      } catch {
        // Welcome mail must not block the learner session.
      }
    }

    try {
      await issueSignupParentEmailVerification(childUserId, value.parentEmail);
    } catch {
      // Parent email verification must not block the learner session.
    }

    const signedIn = await signInAsChild(
      childAuthEmail,
      value.childPassword,
      childUserId,
    );
    if (!signedIn) {
      return await fail(learnerReadySignInError(childUsername));
    }

    await admin.from("profiles").update({ beta_tester: true }).eq("id", parentId);
    await admin.from("profiles").update({ beta_tester: true }).eq("id", childUserId);

    const progressSaved = await writeChildProgress(childUserId, input.progress);

    const account: LearnerAccountSnapshot = {
      userId: childUserId,
      username: childUsername,
      curriculumCohort: childCohort,
      accountRole: "child",
      accountStatus: "active",
      consentApprovedAt: new Date().toISOString(),
      parentApprovalRequired: null,
      parentEmail: value.parentEmail,
      learnerEmail: null,
    };

    return { success: true, account, progressSaved };
  } catch {
    if (rollbackParent && createdParentId) {
      await deleteParent(admin, createdParentId);
    }
    return await fail(
      rollbackParent
        ? BETA_SAVE_NOTHING_KEPT_ERROR
        : "We could not finish saving. Submit this form again to keep playing.",
    );
  }
}

async function fail(error: string): Promise<{ success: false; error: string }> {
  await signOutLocal();
  return { success: false, error };
}

async function signedInAccountRole(admin: Admin): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    const userId = data.user?.id?.trim();
    if (!userId) return null;
    const profile = await loadProfile(admin, userId);
    return profile?.accountRole ?? "signed-in";
  } catch {
    return null;
  }
}

async function loadProfile(
  admin: Admin,
  userId: string,
): Promise<{ accountRole: string; username: string } | null> {
  const { data, error } = await admin
    .from("profiles")
    .select("account_role, username")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) return null;
  const accountRole =
    typeof data.account_role === "string" ? data.account_role : "";
  const username = typeof data.username === "string" ? data.username.trim() : "";
  if (!accountRole) return null;
  return { accountRole, username };
}

async function listLinkedChildren(
  admin: Admin,
  parentId: string,
): Promise<LinkedChildRow[]> {
  const { data: links, error } = await admin
    .from("parent_child")
    .select("child_id")
    .eq("parent_id", parentId);
  if (error) {
    throw new Error(error.message || "Could not load linked learners.");
  }
  const ids = (links ?? [])
    .map((row) => row.child_id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);
  if (ids.length === 0) return [];

  const { data: profiles, error: profileError } = await admin
    .from("profiles")
    .select("id, username, account_role, curriculum_cohort")
    .in("id", ids);
  if (profileError) {
    throw new Error(profileError.message || "Could not load linked learners.");
  }

  const children: LinkedChildRow[] = [];
  for (const row of profiles ?? []) {
    if (row.account_role !== "child" || typeof row.username !== "string") continue;
    const username = row.username.trim();
    if (!username) continue;
    const cohort = row.curriculum_cohort;
    children.push({
      userId: row.id,
      username,
      cohort:
        cohort === "explorer" || cohort === "pathfinder" || cohort === "maverick"
          ? cohort
          : null,
    });
  }
  return children;
}

async function authEmailForUser(admin: Admin, userId: string): Promise<string | null> {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error) return null;
  const email = data.user?.email?.trim();
  return email || null;
}

async function parentPasswordMatches(email: string, password: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  const matches = !error && Boolean(data.user);
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  return matches;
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

async function deleteParent(admin: Admin, parentId: string): Promise<boolean> {
  const { error } = await admin.auth.admin.deleteUser(parentId);
  return !error;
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
