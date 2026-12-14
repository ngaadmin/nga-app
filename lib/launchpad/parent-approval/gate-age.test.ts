/**
 * Level 4 reads profiles.age_bucket and parent_approval_required.
 * Adults skip. A 16-17 learner also skips when the flag is false.
 * Under 16, a missing flag, and a missing bucket are stopped.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({
  userId: "kid-1" as string | null,
  profile: null as Row | null,
  profileError: null as { message: string } | null,
  parentId: "parent-1" as string | null,
  inviteSentAt: null as string | null,
  inserts: [] as Row[],
}));

function query(table: string) {
  const api = {
    select: () => api,
    eq: () => api,
    maybeSingle: async () => {
      if (table === "profiles") return { data: db.profile, error: db.profileError };
      if (table === "parent_child") {
        return { data: db.parentId ? { parent_id: db.parentId } : null, error: null };
      }
      if (table === "launchpad_learner_ventures") return { data: null, error: null };
      if (table === "parent_email_reach") {
        return {
          data: db.inviteSentAt ? { last_sent_at: db.inviteSentAt } : null,
          error: null,
        };
      }
      return { data: null, error: null };
    },
    insert: async (row: Row) => {
      db.inserts.push(row);
      return { error: null };
    },
    update: () => ({ eq: async () => ({ error: null }) }),
  };
  return api;
}

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: query }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: db.userId ? { id: db.userId } : null } }) },
  }),
}));
vi.mock("@/lib/launchpad/venture-test/launchpad-home-data", () => ({
  liveVentureIds: () => ["dog-walking"],
}));

import {
  loadLaunchpadApprovalGate,
  requestLaunchpadParentApproval,
} from "@/lib/launchpad/parent-approval/server";

function child(
  bucket: string | null,
  status = "active",
  parentApprovalRequired?: boolean | null,
): Row {
  return {
    id: "kid-1",
    account_role: "child",
    account_status: status,
    age_bucket: bucket,
    ...(parentApprovalRequired === undefined
      ? {}
      : { parent_approval_required: parentApprovalRequired }),
  };
}

beforeEach(() => {
  db.userId = "kid-1";
  db.profile = child("under_13");
  db.profileError = null;
  db.parentId = "parent-1";
  db.inviteSentAt = null;
  db.inserts = [];
});

describe("loadLaunchpadApprovalGate age bucket", () => {
  it("stops an under_13 learner", async () => {
    db.profile = child("under_13");
    expect(await loadLaunchpadApprovalGate("dog-walking")).toEqual({
      applies: true,
      status: "none",
      needsParentEmail: false,
    });
  });

  it("asks a teen with no parent for an email and writes nothing", async () => {
    db.profile = child("teen_13_17");
    db.parentId = null;
    expect(await loadLaunchpadApprovalGate("dog-walking")).toEqual({
      applies: true,
      status: "none",
      needsParentEmail: true,
    });
    expect(await requestLaunchpadParentApproval("dog-walking")).toEqual({
      applies: true,
      status: "none",
      needsParentEmail: true,
    });
    expect(db.inserts).toEqual([]);
  });

  it("lets a 16-17 learner with parent_approval_required false through and sends nothing", async () => {
    db.profile = child("teen_13_17", "active", false);
    db.parentId = null;
    const open = { applies: false, status: "none", needsParentEmail: false };
    expect(await loadLaunchpadApprovalGate("dog-walking")).toEqual(open);
    expect(await requestLaunchpadParentApproval("dog-walking")).toEqual(open);
    db.parentId = "parent-1";
    expect(await loadLaunchpadApprovalGate("dog-walking")).toEqual(open);
    expect(await requestLaunchpadParentApproval("dog-walking")).toEqual(open);
    expect(db.inserts).toEqual([]);
  });

  it("still stops a 16-17 learner when the flag is true", async () => {
    db.profile = child("teen_13_17", "active", true);
    expect(await loadLaunchpadApprovalGate("dog-walking")).toEqual({
      applies: true,
      status: "none",
      needsParentEmail: false,
    });
  });

  it("skips an adult, including after a parent flips the bucket", async () => {
    db.profile = child("adult_18_plus");
    const gate = await loadLaunchpadApprovalGate("dog-walking");
    expect(gate).toEqual({ applies: false, status: "none", needsParentEmail: false });
    expect(await requestLaunchpadParentApproval("dog-walking")).toEqual(gate);
    expect(db.inserts).toEqual([]);
  });

  it("shows the sent state after a parent email has gone out", async () => {
    db.profile = child("teen_13_17");
    db.parentId = null;
    db.inviteSentAt = "2026-12-14T00:00:00.000Z";
    expect(await loadLaunchpadApprovalGate("dog-walking")).toEqual({
      applies: true,
      status: "pending",
      needsParentEmail: true,
    });
  });

  it("asks for an email when the bucket is missing and no parent is linked", async () => {
    db.profile = child(null);
    db.parentId = null;
    expect(await loadLaunchpadApprovalGate("dog-walking")).toEqual({
      applies: true,
      status: "none",
      needsParentEmail: true,
    });
    expect(await requestLaunchpadParentApproval("dog-walking")).toEqual({
      applies: true,
      status: "none",
      needsParentEmail: true,
    });
    expect(db.inserts).toEqual([]);
  });

  it("waits on the parent hub when the bucket is missing but a parent is linked", async () => {
    db.profile = child(null);
    expect(await loadLaunchpadApprovalGate("dog-walking")).toEqual({
      applies: true,
      status: "none",
      needsParentEmail: false,
    });
  });

  it("fails closed when the profile read errors", async () => {
    db.profileError = { message: "unavailable" };
    await expect(loadLaunchpadApprovalGate("dog-walking")).rejects.toThrow(
      "approval-gate-unavailable",
    );
  });
});
