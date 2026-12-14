"use server";

import { copyMatrix } from "@/constants/copyMatrix";
import { APPROVAL_KEY_REQUESTED } from "@/lib/launchpad/parent-approval/config";
import {
  parentApprovalStatus,
  withApprovalDecision,
} from "@/lib/launchpad/parent-approval/model";
import { canMarkAgeBucketAdult, parseAgeBucket } from "@/lib/onboarding/age-bucket";
import { checkParentPinWithLockout } from "@/lib/parent/parent-pin-lockout";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const copy = copyMatrix.dashboard.settings.removeParentalOversight;

const PIN_COPY = {
  missing: "Create your Parent PIN first.",
  format: "Enter 4 numbers.",
  wrong: "That PIN didn't match. Try again.",
  locked: "Too many wrong tries.",
};

export type MarkChildAdultResult =
  | { ok: true }
  | { ok: false; error: string };

export type TeenOversightChild = {
  childId: string;
  username: string;
};

async function signedInParentId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/** Linked teens only. The tick box is hidden for every other bucket. */
export async function listTeenChildrenForOversight(): Promise<TeenOversightChild[]> {
  try {
    const parentId = await signedInParentId();
    if (!parentId) return [];
    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("account_role")
      .eq("id", parentId)
      .maybeSingle();
    if (profile?.account_role !== "parent_master") return [];
    const { data: links } = await admin
      .from("parent_child")
      .select("child_id")
      .eq("parent_id", parentId);
    const ids = (links ?? [])
      .map((row) => row.child_id)
      .filter((id): id is string => typeof id === "string");
    if (ids.length === 0) return [];
    const { data: children } = await admin
      .from("profiles")
      .select("id, username, age_bucket, account_role")
      .in("id", ids);
    return (children ?? [])
      .filter(
        (row) =>
          row.account_role === "child" &&
          parseAgeBucket(row.age_bucket) === "teen_13_17" &&
          typeof row.username === "string" &&
          row.username.trim(),
      )
      .map((row) => ({ childId: row.id, username: row.username.trim() }));
  } catch {
    return [];
  }
}

/**
 * A linked parent marks a teen as 18 or over. The Parent PIN is checked with
 * the shared lockout. The same age_bucket field then skips Level 4.
 */
export async function markLinkedChildAdult(input: {
  childId: string;
  pin: string;
}): Promise<MarkChildAdultResult> {
  const childId = input.childId?.trim() ?? "";
  if (!childId) return { ok: false, error: copy.wrongChild };

  const parentId = await signedInParentId();
  if (!parentId) return { ok: false, error: copy.refused };

  const admin = createAdminClient();
  const { data: parent } = await admin
    .from("profiles")
    .select("account_role, parent_pin_hash")
    .eq("id", parentId)
    .maybeSingle();
  if (parent?.account_role !== "parent_master") {
    return { ok: false, error: copy.refused };
  }

  const { data: link } = await admin
    .from("parent_child")
    .select("id")
    .eq("parent_id", parentId)
    .eq("child_id", childId)
    .maybeSingle();
  if (!link) return { ok: false, error: copy.notLinked };

  const { data: child } = await admin
    .from("profiles")
    .select("age_bucket, account_role")
    .eq("id", childId)
    .maybeSingle();
  const bucket = parseAgeBucket(child?.age_bucket);
  if (child?.account_role !== "child" || !canMarkAgeBucketAdult(bucket)) {
    return { ok: false, error: copy.wrongChild };
  }

  const checked = await checkParentPinWithLockout({
    parentId,
    pin: input.pin,
    storedHash: parent.parent_pin_hash,
    copy: PIN_COPY,
  });
  if (!checked.ok) return { ok: false, error: checked.error };

  const now = new Date().toISOString();
  const { error: updated } = await admin
    .from("profiles")
    .update({ age_bucket: "adult_18_plus", updated_at: now })
    .eq("id", childId)
    .eq("age_bucket", "teen_13_17");
  if (updated) return { ok: false, error: copy.wrongChild };

  await admin.from("age_bucket_changes").insert({
    child_id: childId,
    from_bucket: "teen_13_17",
    to_bucket: "adult_18_plus",
    changed_by: parentId,
    changed_at: now,
  });

  await releasePendingLevel4Approvals(admin, childId, now);
  return { ok: true };
}

async function releasePendingLevel4Approvals(
  admin: ReturnType<typeof createAdminClient>,
  childId: string,
  now: string,
): Promise<void> {
  const { data } = await admin
    .from("launchpad_learner_ventures")
    .select("id, wrap_up_confirmed_at")
    .eq("user_id", childId);
  for (const row of data ?? []) {
    const map = row.wrap_up_confirmed_at as Record<string, unknown> | null;
    const status = parentApprovalStatus(map);
    if (status !== "pending" && status !== "declined") continue;
    if (!map || typeof map[APPROVAL_KEY_REQUESTED] !== "string") continue;
    await admin
      .from("launchpad_learner_ventures")
      .update({
        wrap_up_confirmed_at: withApprovalDecision(map, "yes", now),
      })
      .eq("id", row.id);
  }
}
