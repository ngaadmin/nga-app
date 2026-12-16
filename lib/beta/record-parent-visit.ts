import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeEmailAddress } from "@/lib/validation/email";

/** At most one last_seen_at write per parent per hour. */
export const BETA_PARENT_VISIT_THROTTLE_MS = 60 * 60 * 1000;

export type BetaVisitSource = "parent_sign_in" | "child_app_open";

export type BetaParentVisitInsert = {
  user_id: string;
  email: string;
  first_opened_at: string;
  last_seen_at: string;
  source: BetaVisitSource;
};

export type BetaParentVisitPlan =
  | { action: "insert"; row: BetaParentVisitInsert }
  | { action: "touch"; user_id: string; last_seen_at: string }
  | { action: "throttle" }
  | { action: "skip" };

/**
 * First visit writes the parent row. A later visit updates last_seen_at only,
 * and only after an hour. The plan never carries a child id.
 */
export function planBetaParentVisit(input: {
  parentId: string;
  parentEmail: string;
  source: BetaVisitSource;
  existingLastSeenAt: string | null;
  now: Date;
}): BetaParentVisitPlan {
  const email = normalizeEmailAddress(input.parentEmail);
  if (!input.parentId || !email) return { action: "skip" };
  const nowIso = input.now.toISOString();
  if (!input.existingLastSeenAt) {
    return {
      action: "insert",
      row: {
        user_id: input.parentId,
        email,
        first_opened_at: nowIso,
        last_seen_at: nowIso,
        source: input.source,
      },
    };
  }
  const seen = Date.parse(input.existingLastSeenAt);
  if (Number.isNaN(seen)) return { action: "skip" };
  if (input.now.getTime() - seen < BETA_PARENT_VISIT_THROTTLE_MS) {
    return { action: "throttle" };
  }
  return { action: "touch", user_id: input.parentId, last_seen_at: nowIso };
}

type ActorProfile = {
  role: string | null;
  betaTester: boolean;
};

export type BetaVisitStore = {
  loadActor: (actorId: string) => Promise<ActorProfile | null>;
  loadParentIdForChild: (childId: string) => Promise<string | null>;
  loadEmail: (parentId: string) => Promise<string | null>;
  loadLastSeen: (parentId: string) => Promise<string | null>;
  insert: (row: BetaParentVisitInsert) => Promise<void>;
  touch: (parentId: string, lastSeenAt: string) => Promise<void>;
  now: () => Date;
};

/**
 * Parent sign-in, or a flagged child opening the app.
 * The stored row is always the parent. A child id is only used to find that parent.
 */
export async function recordParentBetaVisit(
  input: { actorId: string; source: BetaVisitSource },
  store: BetaVisitStore = adminBetaVisitStore(),
): Promise<BetaParentVisitPlan> {
  const actorId = input.actorId.trim();
  if (!actorId) return { action: "skip" };
  const actor = await store.loadActor(actorId);
  if (!actor?.betaTester) return { action: "skip" };

  let parentId: string | null = null;
  if (input.source === "parent_sign_in" && actor.role === "parent_master") {
    parentId = actorId;
  } else if (input.source === "child_app_open" && actor.role === "child") {
    parentId = await store.loadParentIdForChild(actorId);
  }
  if (!parentId || (input.source === "child_app_open" && parentId === actorId)) {
    return { action: "skip" };
  }

  const email = await store.loadEmail(parentId);
  const plan = planBetaParentVisit({
    parentId,
    parentEmail: email ?? "",
    source: input.source,
    existingLastSeenAt: await store.loadLastSeen(parentId),
    now: store.now(),
  });
  if (plan.action === "insert") await store.insert(plan.row);
  if (plan.action === "touch") await store.touch(plan.user_id, plan.last_seen_at);
  return plan;
}

function adminBetaVisitStore(): BetaVisitStore {
  const admin = createAdminClient();
  return {
    now: () => new Date(),
    async loadActor(actorId) {
      const { data, error } = await admin
        .from("profiles")
        .select("account_role, beta_tester")
        .eq("id", actorId)
        .maybeSingle();
      if (error || !data) return null;
      return {
        role: typeof data.account_role === "string" ? data.account_role : null,
        betaTester: data.beta_tester === true,
      };
    },
    async loadParentIdForChild(childId) {
      const { data, error } = await admin
        .from("parent_child")
        .select("parent_id")
        .eq("child_id", childId)
        .limit(1);
      if (error) return null;
      const parentId = data?.[0]?.parent_id;
      return typeof parentId === "string" ? parentId : null;
    },
    async loadEmail(parentId) {
      const { data, error } = await admin.auth.admin.getUserById(parentId);
      if (error) return null;
      return data.user?.email ?? null;
    },
    async loadLastSeen(parentId) {
      const { data, error } = await admin
        .from("beta_tester_access")
        .select("last_seen_at")
        .eq("user_id", parentId)
        .maybeSingle();
      if (error || !data) return null;
      return typeof data.last_seen_at === "string" ? data.last_seen_at : null;
    },
    async insert(row) {
      const { error } = await admin.from("beta_tester_access").insert(row);
      if (error) throw new Error(error.message);
    },
    async touch(parentId, lastSeenAt) {
      const { error } = await admin
        .from("beta_tester_access")
        .update({ last_seen_at: lastSeenAt })
        .eq("user_id", parentId);
      if (error) throw new Error(error.message);
    },
  };
}
