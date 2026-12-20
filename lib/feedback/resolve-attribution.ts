import "server-only";

import {
  feedbackAttributionEmail,
  feedbackAttributionUserId,
  type FeedbackActorRole,
} from "@/lib/feedback/feedback-rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { normalizeEmailAddress } from "@/lib/validation/email";

type ClaimRecord = Record<string, unknown> | null;

export type StoredContact =
  | { ok: true; userId: string | null; email: string | null; viaAdmin: boolean }
  | { ok: false; status: number; error: string };

function asRole(value: unknown): FeedbackActorRole | null {
  if (value === "parent_master" || value === "teacher" || value === "child") return value;
  return null;
}

async function readOwnAccountEmail(
  supabase: Awaited<ReturnType<typeof createClient>>,
  claims: ClaimRecord,
): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getUser();
    const fromUser = normalizeEmailAddress(data.user?.email);
    if (fromUser) return fromUser;
  } catch {
    // Fall through to the signed JWT claim.
  }
  const claimEmail = claims && typeof claims.email === "string" ? claims.email : null;
  return normalizeEmailAddress(claimEmail) ?? null;
}

async function linkedParentId(
  admin: ReturnType<typeof createAdminClient>,
  learnerId: string,
): Promise<string | null> {
  const { data: link, error: linkError } = await admin
    .from("parent_child")
    .select("parent_id")
    .eq("child_id", learnerId)
    .maybeSingle();
  if (linkError) throw new Error("parent link lookup failed");

  const parentId = link && typeof link.parent_id === "string" ? link.parent_id : null;
  if (!parentId || parentId === learnerId) return null;

  const { data: parent, error: parentError } = await admin
    .from("profiles")
    .select("account_role")
    .eq("id", parentId)
    .maybeSingle();
  if (parentError) throw new Error("parent profile lookup failed");
  if (parent?.account_role !== "parent_master") return null;
  return parentId;
}

async function parentAccountEmail(
  admin: ReturnType<typeof createAdminClient>,
  parentId: string,
): Promise<string | null> {
  const { data, error } = await admin.auth.admin.getUserById(parentId);
  if (error) return null;
  return normalizeEmailAddress(data.user?.email) ?? null;
}

/**
 * Who a note is stored under.
 * A learner is attributed to the linked parent. Their own id is never returned.
 * `viaAdmin` is true when the insert must use the service role (learner sessions).
 */
export async function resolveStoredContact(submittedEmail: string | null): Promise<StoredContact> {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = (claimsData?.claims ?? null) as ClaimRecord;
  const actorId = typeof claims?.sub === "string" && claims.sub ? claims.sub : null;

  let role: FeedbackActorRole | null = null;
  if (actorId) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("account_role")
      .eq("id", actorId)
      .maybeSingle();
    if (profileError) return { ok: false, status: 500, error: "Could not send. Try again." };
    role = asRole(profile?.account_role);
    if (!role) {
      return { ok: false, status: 403, error: "Feedback is not available for this account." };
    }
  }

  if (role === "child" && actorId) {
    const admin = createAdminClient();
    const parentId = await linkedParentId(admin, actorId);
    const storedUserId = feedbackAttributionUserId({
      actorId,
      role: "child",
      parentId,
    });
    const safeUserId = storedUserId === actorId ? null : storedUserId;
    const accountEmail =
      safeUserId && safeUserId !== actorId ? await parentAccountEmail(admin, safeUserId) : null;
    return {
      ok: true,
      viaAdmin: true,
      userId: safeUserId,
      email: feedbackAttributionEmail({
        role: "child",
        submittedEmail,
        accountEmail,
        storedUserId: safeUserId,
      }),
    };
  }

  const storedUserId = feedbackAttributionUserId({
    actorId,
    role,
    parentId: null,
  });
  const accountEmail =
    role === "parent_master" || role === "teacher"
      ? await readOwnAccountEmail(supabase, claims)
      : null;

  const email = feedbackAttributionEmail({
    role,
    submittedEmail,
    accountEmail,
    storedUserId,
  });
  // Unsigned guests must send a parent email so the free year can be matched.
  if (!actorId && !email) {
    return { ok: false, status: 400, error: "Enter a valid email address." };
  }

  return {
    ok: true,
    viaAdmin: false,
    userId: storedUserId,
    email,
  };
}
