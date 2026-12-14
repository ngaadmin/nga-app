/**
 * Level 4 stop follows profiles.parent_approval_required.
 * true enforces, false skips and sends nothing, null fails closed.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({
  userId: "kid-1" as string | null,
  profile: null as Row | null,
  profileError: null as { message: string } | null,
  parentId: "parent-1" as string | null,
  venture: null as Row | null,
  inserts: [] as Row[],
}));

function query(table: string) {
  const filters: Array<[string, unknown]> = [];
  const api = {
    select: () => api,
    eq: (col: string, val: unknown) => {
      filters.push([col, val]);
      return api;
    },
    maybeSingle: async () => {
      if (table === "profiles") {
        return { data: db.profile, error: db.profileError };
      }
      if (table === "parent_child") {
        const linked = filters.every(([col, val]) =>
          col === "child_id" ? val === "kid-1" && db.parentId : true,
        );
        return {
          data: linked && db.parentId ? { parent_id: db.parentId } : null,
          error: null,
        };
      }
      if (table === "launchpad_learner_ventures") {
        return { data: db.venture, error: null };
      }
      return { data: null, error: null };
    },
    insert: async (row: Row) => {
      db.inserts.push(row);
      return { error: null };
    },
    update: () => ({
      eq: async () => ({ error: null }),
    }),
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

function child(flag: boolean | null): Row {
  return {
    id: "kid-1",
    account_role: "child",
    account_status: "active",
    parent_approval_required: flag,
  };
}

beforeEach(() => {
  db.userId = "kid-1";
  db.profile = child(true);
  db.profileError = null;
  db.parentId = "parent-1";
  db.venture = null;
  db.inserts = [];
});

describe("loadLaunchpadApprovalGate age flag", () => {
  it("enforces the stop when parent_approval_required is true", async () => {
    db.profile = child(true);
    const gate = await loadLaunchpadApprovalGate("dog-walking");
    expect(gate).toEqual({ applies: true, status: "none" });
  });

  it("lets a 16+ learner through and does not look up a request", async () => {
    db.profile = child(false);
    const gate = await loadLaunchpadApprovalGate("dog-walking");
    expect(gate).toEqual({ applies: false, status: "none" });
  });

  it("fails closed when parent_approval_required is null", async () => {
    db.profile = child(null);
    const gate = await loadLaunchpadApprovalGate("dog-walking");
    expect(gate).toEqual({ applies: true, status: "none" });
  });

  it("fails closed when the profile read errors", async () => {
    db.profileError = { message: "unavailable" };
    await expect(loadLaunchpadApprovalGate("dog-walking")).rejects.toThrow(
      "approval-gate-unavailable",
    );
  });
});

describe("requestLaunchpadParentApproval age flag", () => {
  it("sends a request for an under-16 learner", async () => {
    db.profile = child(true);
    const gate = await requestLaunchpadParentApproval("dog-walking");
    expect(gate).toEqual({ applies: true, status: "pending" });
    expect(db.inserts).toHaveLength(1);
  });

  it("sends nothing for a 16+ learner", async () => {
    db.profile = child(false);
    const gate = await requestLaunchpadParentApproval("dog-walking");
    expect(gate).toEqual({ applies: false, status: "none" });
    expect(db.inserts).toEqual([]);
  });

  it("still sends a request when the flag is null", async () => {
    db.profile = child(null);
    const gate = await requestLaunchpadParentApproval("dog-walking");
    expect(gate).toEqual({ applies: true, status: "pending" });
    expect(db.inserts).toHaveLength(1);
  });
});
