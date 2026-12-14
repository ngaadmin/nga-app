"use server";

import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { liveVentureIds } from "@/lib/launchpad/venture-test/launchpad-home-data";
import {
  isVentureId,
  launchpadParentStopRequired,
  launchpadStopNeedsParentEmail,
  readAgeBucket,
  NO_APPROVAL_GATE,
  parentApprovalStatus,
  withApprovalDecision,
  withApprovalRequested,
  learnerApprovalGate,
  type LearnerApprovalGateView,
  type ParentApprovalStatus,
} from "@/lib/launchpad/parent-approval/model";

/**
 * Launchpad parent approval, server side. Reads and writes the learner's
 * launchpad_learner_ventures row with the service role, after checking who is
 * asking: the learner for their own row, or the linked parent holding a Parent
 * PIN gate pass. Nothing here changes the schema.
 */

type VentureRow = {
  id: string;
  wrap_up_confirmed_at: Record<string, unknown> | null;
};

async function signedInUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

async function readVentureRow(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  ventureId: string,
): Promise<VentureRow | null> {
  const { data } = await admin
    .from("launchpad_learner_ventures")
    .select("id, wrap_up_confirmed_at")
    .eq("user_id", userId)
    .eq("venture_id", ventureId)
    .maybeSingle();
  return (data as VentureRow | null) ?? null;
}

/** The learner's linked parent, from parent_child. Null when there is none. */
async function linkedParentId(
  admin: ReturnType<typeof createAdminClient>,
  childId: string,
): Promise<string | null> {
  const { data } = await admin
    .from("parent_child")
    .select("parent_id")
    .eq("child_id", childId)
    .maybeSingle();
  return (data?.parent_id as string | undefined) ?? null;
}

/**
 * Stored age bucket and parent_approval_required flag for an active child.
 * `null` profile when this user is not an active child. A missing bucket is
 * null on the returned object and still fails closed at Level 4. A missing
 * flag is null and still enforces the stop for anyone who is not an adult.
 * A profile read error throws. Birth year is not selected.
 */
function readParentApprovalRequired(value: unknown): boolean | null {
  return value === true || value === false ? value : null;
}

async function loadActiveChildAgeBucket(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
): Promise<{
  bucket: ReturnType<typeof readAgeBucket>;
  parentApprovalRequired: boolean | null;
} | null> {
  const { data, error } = await admin
    .from("profiles")
    .select("account_role, account_status, age_bucket, parent_approval_required")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error("approval-gate-unavailable");
  if (data?.account_role !== "child") return null;
  const status = typeof data.account_status === "string" ? data.account_status : "";
  const bucket = readAgeBucket(data.age_bucket);
  const active = status === "active";
  const pendingUnder13 = status === "pending_consent" && bucket === "under_13";
  if (!active && !pendingUnder13) return null;
  return {
    bucket,
    parentApprovalRequired: readParentApprovalRequired(data.parent_approval_required),
  };
}

/** True once a parent email has actually been sent for this learner. */
async function parentInviteAlreadySent(
  admin: ReturnType<typeof createAdminClient>,
  childId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("parent_email_reach")
    .select("last_sent_at")
    .eq("child_id", childId)
    .maybeSingle();
  if (error) return false;
  return typeof data?.last_sent_at === "string" && data.last_sent_at.length > 0;
}

async function writeMilestones(
  admin: ReturnType<typeof createAdminClient>,
  row: VentureRow | null,
  userId: string,
  ventureId: string,
  milestones: Record<string, unknown>,
): Promise<boolean> {
  if (row) {
    const { error } = await admin
      .from("launchpad_learner_ventures")
      .update({ wrap_up_confirmed_at: milestones })
      .eq("id", row.id);
    return !error;
  }
  const { error } = await admin.from("launchpad_learner_ventures").insert({
    user_id: userId,
    venture_id: ventureId,
    current_level: 4,
    wrap_up_confirmed_at: milestones,
  });
  return !error;
}

/**
 * The learner's view of the stop for one venture.
 * profiles.age_bucket drives the stop. under_13 enforces it. adult_18_plus
 * skips it and sends no parent request. A 16-17 learner (teen_13_17) also
 * skips when parent_approval_required is false. Under 16 and a missing flag
 * still wait. A missing bucket fails closed and enforces the stop.
 * Birth year is not read.
 * A learner with no linked parent is asked for a parent email. A linked
 * parent waits on the Parent Hub. A profile read error throws so the screen
 * retries instead of opening the task.
 */
export async function loadLaunchpadApprovalGate(
  ventureId: string,
): Promise<LearnerApprovalGateView> {
  if (!isVentureId(ventureId)) return NO_APPROVAL_GATE;
  // No session (a guest, or an environment with no Supabase): nothing to gate.
  const userId = await signedInUserId().catch(() => null);
  if (!userId) return NO_APPROVAL_GATE;
  try {
    const admin = createAdminClient();
    const loaded = await loadActiveChildAgeBucket(admin, userId);
    if (!loaded || !launchpadParentStopRequired(loaded.bucket, loaded.parentApprovalRequired)) {
      return NO_APPROVAL_GATE;
    }
    const hasParent = (await linkedParentId(admin, userId)) !== null;
    const needsParentEmail = launchpadStopNeedsParentEmail(loaded.bucket, hasParent);
    const row = await readVentureRow(admin, userId, ventureId);
    if (needsParentEmail) {
      const status = parentApprovalStatus(row?.wrap_up_confirmed_at);
      if (status === "approved") {
        return { applies: true, status: "approved", needsParentEmail: false };
      }
      const invited = await parentInviteAlreadySent(admin, userId);
      return {
        applies: true,
        status: invited ? "pending" : "none",
        needsParentEmail: true,
      };
    }
    return learnerApprovalGate(hasParent, row?.wrap_up_confirmed_at).view;
  } catch {
    // A signed-in learner fails closed: the screen shows a retry, never the task.
    throw new Error("approval-gate-unavailable");
  }
}

/**
 * The learner reached the stop. Sends the request to the parent once: the
 * parent sees it in the Parent Hub and the unread dot and count follow.
 * Calling again never re-sends and never resets an answer.
 * An adult gets no request. A 16-17 learner with parent_approval_required
 * false gets no request. A learner with no parent yet gets no Parent Hub
 * row. The email form sends the invite.
 */
export async function requestLaunchpadParentApproval(
  ventureId: string,
): Promise<LearnerApprovalGateView> {
  if (!isVentureId(ventureId) || !liveVentureIds().includes(ventureId)) {
    return NO_APPROVAL_GATE;
  }
  const userId = await signedInUserId();
  if (!userId) return NO_APPROVAL_GATE;
  const admin = createAdminClient();
  const loaded = await loadActiveChildAgeBucket(admin, userId);
  if (!loaded || !launchpadParentStopRequired(loaded.bucket, loaded.parentApprovalRequired)) {
    return NO_APPROVAL_GATE;
  }
  const hasParent = (await linkedParentId(admin, userId)) !== null;
  if (launchpadStopNeedsParentEmail(loaded.bucket, hasParent)) {
    return { applies: true, status: "none", needsParentEmail: true };
  }
  const row = hasParent ? await readVentureRow(admin, userId, ventureId) : null;
  const { view, needsRequest } = learnerApprovalGate(hasParent, row?.wrap_up_confirmed_at);
  if (!needsRequest) return view;
  const saved = await writeMilestones(
    admin,
    row,
    userId,
    ventureId,
    withApprovalRequested(row?.wrap_up_confirmed_at, new Date().toISOString()),
  );
  if (!saved) throw new Error("approval-request-failed");
  return { applies: true, status: "pending", needsParentEmail: false };
}

/**
 * Parent answers: yes or not now, in one tap from the review sheet. The Parent
 * PIN is asked once, when the parent opens the Parent Hub, so there is no second
 * PIN here. The caller must still be the signed-in parent_master account that is
 * linked to this learner in parent_child. A yes can't be turned back into a no.
 */
export async function decideLaunchpadApproval(
  learnerId: string,
  ventureId: string,
  decision: "yes" | "no",
): Promise<{ ok: true; status: ParentApprovalStatus } | { ok: false; error: string }> {
  try {
    if (!isVentureId(ventureId) || (decision !== "yes" && decision !== "no")) {
      return { ok: false, error: "That request isn't valid." };
    }
    const parentId = await signedInUserId();
    if (!parentId) return { ok: false, error: "Sign in as a parent first." };
    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("account_role")
      .eq("id", parentId)
      .maybeSingle();
    if (profile?.account_role !== "parent_master") {
      return { ok: false, error: "Only a parent can answer this." };
    }
    const { data: link } = await admin
      .from("parent_child")
      .select("id")
      .eq("parent_id", parentId)
      .eq("child_id", learnerId)
      .maybeSingle();
    if (!link) return { ok: false, error: "That learner isn't linked to your account." };
    const row = await readVentureRow(admin, learnerId, ventureId);
    const current = parentApprovalStatus(row?.wrap_up_confirmed_at);
    if (current === "none") return { ok: false, error: "There is no request to answer yet." };
    if (current === "approved" && decision === "no") {
      return { ok: true, status: "approved" };
    }
    const saved = await writeMilestones(
      admin,
      row,
      learnerId,
      ventureId,
      withApprovalDecision(row?.wrap_up_confirmed_at, decision, new Date().toISOString()),
    );
    if (!saved) return { ok: false, error: "Could not save that. Try again." };
    return { ok: true, status: decision === "yes" ? "approved" : "declined" };
  } catch {
    return { ok: false, error: "Could not save that. Try again." };
  }
}

/** Count for the red dot and the menu pill: requests still waiting on this parent. */
export async function loadParentHubUnreadCount(): Promise<number> {
  try {
    const parentId = await signedInUserId();
    if (!parentId) return 0;
    const admin = createAdminClient();
    // The role and the links only need the parent id, so ask together.
    const [{ data: profile }, { data: links }] = await Promise.all([
      admin.from("profiles").select("account_role").eq("id", parentId).maybeSingle(),
      admin.from("parent_child").select("child_id").eq("parent_id", parentId),
    ]);
    if (profile?.account_role !== "parent_master") return 0;
    const childIds = (links ?? []).map((row) => row.child_id as string);
    if (childIds.length === 0) return 0;
    const { data } = await admin
      .from("launchpad_learner_ventures")
      .select("wrap_up_confirmed_at")
      .in("user_id", childIds);
    return (data ?? []).filter(
      (row) => parentApprovalStatus(row.wrap_up_confirmed_at as Record<string, unknown>) === "pending",
    ).length;
  } catch {
    return 0;
  }
}
