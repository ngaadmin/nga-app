import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { EMAIL_PATTERN } from "@/lib/validation/email";
import { findAuthUserIdByEmail } from "@/lib/onboarding/parent-master-lookup";
import type { LearnerAccountSnapshot } from "@/lib/onboarding/learner-account";
import { readLearnerProgressRow } from "@/lib/onboarding/learner-progress-store";
import { parseMasteryCohort } from "@/lib/dashboard/mastery-cohort";
import { recordParentBetaVisit } from "@/lib/beta/record-parent-visit";
import { storedClassPasswordCanSignIn } from "@/lib/school/class-password";

export const SIGN_IN_MISMATCH_ERROR =
  "Those details don't match. Check your email or username and password.";

export const SIGN_IN_UNAVAILABLE_ERROR =
  "Could not sign in. Try again shortly.";

/**
 * Sign in with username or email + password against Supabase Auth.
 * Explorers use a placeholder inbox, so username is resolved to that address.
 */
export async function signInSupabaseAccount(input: {
  identifier: string;
  password: string;
}): Promise<
  | { success: true; account: LearnerAccountSnapshot }
  | { success: false; error: string }
> {
  const identifier = input.identifier.trim();
  const password = input.password;
  if (!identifier || !storedClassPasswordCanSignIn(password)) {
    return { success: false, error: SIGN_IN_MISMATCH_ERROR };
  }

  let authEmail: string | null = null;
  let userId: string | null = null;
  let identifierKind: "email" | "username" = "username";

  if (EMAIL_PATTERN.test(identifier.toLowerCase())) {
    identifierKind = "email";
    authEmail = identifier.toLowerCase();
    userId = await findAuthUserIdByEmail(authEmail);
    if (userId) {
      await confirmChildAuthEmailIfNeeded(userId);
    }
  } else {
    const resolved = await resolveAuthEmailByUsername(identifier);
    if (!resolved) {
      console.info("[sign-in] username did not resolve to an auth user");
      return { success: false, error: SIGN_IN_MISMATCH_ERROR };
    }
    authEmail = resolved.email;
    userId = resolved.userId;
    await confirmChildAuthEmailIfNeeded(userId);
  }

  console.info("[sign-in] resolved auth user", {
    userId,
    identifierKind,
    placeholderEmail: isPlaceholderAuthEmail(authEmail),
  });

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: authEmail,
    password,
  });

  if (error || !data.user) {
    console.error("[sign-in] Supabase Auth rejected sign-in", {
      userId,
      authUserId: data.user?.id ?? null,
      idsMatch: Boolean(userId) && data.user?.id === userId,
      code: error?.code ?? null,
      message: error?.message ?? "no user",
    });
    return { success: false, error: SIGN_IN_MISMATCH_ERROR };
  }

  if (userId && data.user.id !== userId) {
    console.error("[sign-in] resolved user id differs from Auth session", {
      resolvedUserId: userId,
      authUserId: data.user.id,
    });
  }

  const account = await loadLearnerAccountById(
    userId ?? data.user.id,
    data.user.email ?? authEmail,
  );
  if (!account) {
    console.error("[sign-in] Auth succeeded but profile was not found");
    return {
      success: false,
      error: "We could not open your profile. Try again.",
    };
  }

  try {
    await recordParentBetaVisit({ actorId: account.userId, source: "parent_sign_in" });
  } catch {
    console.error("[beta-visit] parent sign-in was not recorded");
  }

  return { success: true, account };
}

export async function resolveAuthEmailByUsername(
  username: string,
): Promise<{ userId: string; email: string } | null> {
  const admin = createAdminClient();
  const profile = await loadProfileByUsername(admin, username);
  if (!profile?.id) return null;

  const { data, error } = await admin.auth.admin.getUserById(profile.id);
  const email = data.user?.email?.trim();
  if (error || !email) return null;
  return { userId: profile.id, email };
}

function escapeIlikeExact(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

export async function loadProfileByUsername(
  admin: ReturnType<typeof createAdminClient>,
  username: string,
): Promise<{
  id: string;
  username: string | null;
  account_role: string | null;
} | null> {
  const trimmed = username.trim();
  if (!trimmed) return null;

  const exact = await admin
    .from("profiles")
    .select("id, username, account_role")
    .eq("username", trimmed)
    .maybeSingle();
  if (exact.data?.id) return exact.data;

  const { data } = await admin
    .from("profiles")
    .select("id, username, account_role")
    .ilike("username", escapeIlikeExact(trimmed))
    .maybeSingle();
  return data?.id ? data : null;
}

async function confirmChildAuthEmailIfNeeded(userId: string): Promise<void> {
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("account_role")
    .eq("id", userId)
    .maybeSingle();
  if (profile?.account_role !== "child") return;

  const { data } = await admin.auth.admin.getUserById(userId);
  if (!data.user?.email || data.user.email_confirmed_at) return;

  const { error } = await admin.auth.admin.updateUserById(userId, {
    email_confirm: true,
  });
  if (error) {
    console.error("[sign-in] could not confirm learner email", {
      userId,
      message: error.message,
    });
    return;
  }
  console.info("[sign-in] confirmed learner email for sign-in", { userId });
}

export async function loadLearnerAccountById(
  userId: string,
  authEmail: string | null,
): Promise<LearnerAccountSnapshot | null> {
  const admin = createAdminClient();
  const withTeacher = await admin
    .from("profiles")
    .select(
      "id, username, curriculum_cohort, account_role, account_status, consent_approved_at, is_teacher, parent_approval_required",
    )
    .eq("id", userId)
    .maybeSingle();
  const profileQuery =
    withTeacher.error && /is_teacher|does not exist/i.test(withTeacher.error.message)
      ? await admin
          .from("profiles")
          .select(
            "id, username, curriculum_cohort, account_role, account_status, consent_approved_at, parent_approval_required",
          )
          .eq("id", userId)
          .maybeSingle()
      : withTeacher;
  const profile = profileQuery.data as
    | {
        id: string;
        username: string | null;
        curriculum_cohort?: string | null;
        account_role: string | null;
        account_status: string | null;
        consent_approved_at: string | null;
        is_teacher?: boolean | null;
        parent_approval_required?: boolean | null;
      }
    | null;
  const error = profileQuery.error;

  if (error || !profile?.id) {
    console.error("[sign-in] Profile lookup failed", {
      message: error?.message ?? "missing row",
    });
    return null;
  }
  if (
    profile.account_role !== "child" &&
    profile.account_role !== "parent_master" &&
    profile.account_role !== "teacher"
  ) {
    console.error("[sign-in] Profile role rejected", {
      role: profile.account_role,
    });
    return null;
  }
  if (profile.account_role === "child" && !profile.username) {
    console.error("[sign-in] Child profile is missing a username");
    return null;
  }
  if (
    profile.account_status !== "pending_consent" &&
    profile.account_status !== "declined" &&
    profile.account_status !== "active"
  ) {
    console.error("[sign-in] Profile status rejected", {
      status: profile.account_status,
    });
    return null;
  }

  const { data: authUser } = await admin.auth.admin.getUserById(userId);
  const mustChangePassword =
    authUser.user?.user_metadata?.mustChangePassword === true;

  const normalizedAuthEmail =
    authEmail && EMAIL_PATTERN.test(authEmail.trim().toLowerCase())
      ? authEmail.trim().toLowerCase()
      : null;
  const parentEmail =
    profile.account_role === "parent_master" || profile.account_role === "teacher"
      ? normalizedAuthEmail
      : await loadLatestParentEmail(admin, userId);
  const learnerEmail =
    profile.account_role === "parent_master" || profile.account_role === "teacher"
      ? normalizedAuthEmail
      : isPlaceholderAuthEmail(authEmail)
        ? null
        : normalizedAuthEmail;

  const username =
    typeof profile.username === "string" && profile.username.trim()
      ? profile.username.trim()
      : profile.account_role === "parent_master"
        ? `p${userId.replace(/-/g, "").slice(0, 19)}`
        : profile.account_role === "teacher"
          ? `t${userId.replace(/-/g, "").slice(0, 19)}`
          : "";
  if (!username) return null;

  const progress = await readLearnerProgressRow(userId);

  return {
    userId: profile.id,
    username,
    curriculumCohort: parseMasteryCohort(profile.curriculum_cohort),
    accountRole: profile.account_role,
    isTeacher: profile.is_teacher === true || profile.account_role === "teacher",
    accountStatus: profile.account_status as "pending_consent" | "declined" | "active",
    consentApprovedAt: profile.consent_approved_at ?? null,
    parentApprovalRequired:
      profile.parent_approval_required === true
        ? true
        : profile.parent_approval_required === false
          ? false
          : null,
    parentEmail,
    learnerEmail,
    mustChangePassword,
    progress,
  };
}

async function loadLatestParentEmail(
  admin: ReturnType<typeof createAdminClient>,
  childId: string,
): Promise<string | null> {
  const { data } = await admin
    .from("consent_requests")
    .select("parent_email")
    .eq("child_id", childId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const email = data?.parent_email?.trim().toLowerCase();
  return email && EMAIL_PATTERN.test(email) ? email : null;
}

function isPlaceholderAuthEmail(email: string | null): boolean {
  const lower = email?.trim().toLowerCase() ?? "";
  return (
    lower.endsWith(".invalid") ||
    lower.endsWith("@users.nextgenachievers.internal")
  );
}

