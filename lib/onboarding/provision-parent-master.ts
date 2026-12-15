import "server-only";

import {
  ADULT_PASSWORD_MIN_LENGTH,
  ADULT_PASSWORD_TOO_SHORT_ERROR,
} from "@/lib/auth/password-policy";
import { recordTermsAcceptance } from "@/lib/legal/record-terms-acceptance";
import { checkTermsAcceptance } from "@/lib/legal/terms-consent";
import { BETA_PARENT_EMAIL_TAKEN_ERROR } from "@/lib/onboarding/beta-household-input";
import { findAuthUserIdByEmail } from "@/lib/onboarding/parent-master-lookup";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeEmailAddress } from "@/lib/validation/email";

const MIN_PASSWORD_LENGTH = ADULT_PASSWORD_MIN_LENGTH;

export type ProvisionParentMasterInput = {
  password: string;
  email: string;
  marketingOptIn?: boolean;
  /** Terms tick box. Must be `true`. */
  termsAccepted?: boolean;
  /** Beta entry (/onboarding/save). */
  betaTester?: boolean;
};

export type ProvisionParentMasterResult =
  | {
      ok: true;
      parentId: string;
      parentUsername: string;
      parentEmail: string;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Creates a parent master and records Terms acceptance.
 * Does not sign anyone in and does not send mail. Callers decide the session.
 */
export async function provisionParentMaster(
  input: ProvisionParentMasterInput,
): Promise<ProvisionParentMasterResult> {
  const terms = checkTermsAcceptance({
    audience: "can_agree",
    termsAccepted: input.termsAccepted,
  });
  if (!terms.ok) {
    return { ok: false, error: terms.error };
  }

  if (input.password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: ADULT_PASSWORD_TOO_SHORT_ERROR };
  }

  const parentEmail = normalizeEmailAddress(input.email);
  if (!parentEmail) {
    return { ok: false, error: "Please enter a valid email address." };
  }

  const existingAuthId = await findAuthUserIdByEmail(parentEmail);
  if (existingAuthId) {
    return { ok: false, error: BETA_PARENT_EMAIL_TAKEN_ERROR };
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Supabase admin client is not configured.",
    };
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: parentEmail,
    password: input.password,
    email_confirm: true,
  });

  if (createError || !created.user) {
    return {
      ok: false,
      error: createError?.message || "Could not create the parent master account.",
    };
  }

  const parentId = created.user.id;
  const { data: parentSaved, error: profileError } = await admin
    .from("profiles")
    .update({
      account_role: "parent_master",
      account_status: "active",
      marketing_opt_in: Boolean(input.marketingOptIn),
      ...(input.betaTester ? { beta_tester: true } : {}),
    })
    .eq("id", parentId)
    .select("id, username, account_role, account_status")
    .maybeSingle();

  if (
    profileError ||
    !parentSaved ||
    parentSaved.account_role !== "parent_master" ||
    parentSaved.account_status !== "active"
  ) {
    await admin.auth.admin.deleteUser(parentId);
    return {
      ok: false,
      error: profileError?.message || "Could not save the parent profile.",
    };
  }

  const recorded = await recordTermsAcceptance(
    admin,
    parentId,
    new Date().toISOString(),
    { includeBetaTerms: input.betaTester === true },
  );
  if (!recorded.ok) {
    await admin.auth.admin.deleteUser(parentId);
    return { ok: false, error: recorded.error };
  }

  const parentUsername =
    typeof parentSaved.username === "string" && parentSaved.username.trim()
      ? parentSaved.username.trim()
      : `p${parentId.replace(/-/g, "").slice(0, 19)}`;

  if (parentUsername !== parentSaved.username) {
    await admin
      .from("profiles")
      .update({ username: parentUsername })
      .eq("id", parentId);
  }

  return {
    ok: true,
    parentId,
    parentUsername,
    parentEmail,
  };
}
