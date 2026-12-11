"use server";

import "server-only";

import { createClient } from "@/lib/supabase/server";
import { sendOnboardingEmail } from "@/lib/email/resend-client";
import { provisionParentMaster } from "@/lib/onboarding/provision-parent-master";

export type CreateParentMasterInput = {
  password: string;
  email: string;
  marketingOptIn?: boolean;
  /** Terms tick box. Must be `true`. */
  termsAccepted?: boolean;
};

export type CreateParentMasterResult =
  | {
      success: true;
      parentId: string;
      parentUsername: string;
      parentEmail: string;
    }
  | {
      success: false;
      error: string;
    };

/**
 * Standalone parent master create (Settings). Email is the login identity.
 * No parent username is collected. Signs the browser in as the parent.
 */
export async function createParentMasterAccount(
  input: CreateParentMasterInput,
): Promise<CreateParentMasterResult> {
  const created = await provisionParentMaster(input);
  if (!created.ok) {
    return { success: false, error: created.error };
  }

  try {
    const supabase = await createClient();
    await supabase.auth.signInWithPassword({
      email: created.parentEmail,
      password: input.password,
    });
  } catch {
    // Local session still lands; the parent can sign in again later.
  }

  try {
    await sendOnboardingEmail({
      type: "PARENT_WELCOME",
      recipientEmail: created.parentEmail,
      data: { username: created.parentUsername },
    });
  } catch {
    // Welcome mail must not block the new parent account.
  }

  return {
    success: true,
    parentId: created.parentId,
    parentUsername: created.parentUsername,
    parentEmail: created.parentEmail,
  };
}
