import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashCredential } from "@/lib/auth/credential-hash";

vi.mock("server-only", () => ({}));

const HASH = hashCredential("1234");

const db = vi.hoisted(() => ({
  userId: "parent-1" as string | null,
  role: "parent_master" as string,
  pinHash: "" as string,
  linked: true,
  bucket: "teen_13_17" as string | null,
  childRole: "child",
  updates: [] as Record<string, unknown>[],
  audits: [] as Record<string, unknown>[],
  ventures: [] as { id: string; wrap_up_confirmed_at: Record<string, unknown> }[],
  pinMisses: 0,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: db.userId ? { id: db.userId } : null } }) },
  }),
}));

vi.mock("@/lib/parent/parent-pin-lockout", () => ({
  checkParentPinWithLockout: async (input: { pin: string; storedHash: string }) => {
    if (input.pin !== "1234" || input.storedHash !== HASH) {
      db.pinMisses += 1;
      return { ok: false, reason: "wrong", error: "That PIN didn't match. Try again.", lockedUntil: null, triesLeft: 4 };
    }
    return { ok: true, reason: "ok", lockedUntil: null, triesLeft: 5 };
  },
}));

function query(table: string) {
  const filters: Array<[string, unknown]> = [];
  let patch: Record<string, unknown> | null = null;
  const api = {
    select: () => api,
    eq: (col: string, val: unknown) => {
      filters.push([col, val]);
      return api;
    },
    update: (next: Record<string, unknown>) => {
      patch = next;
      return api;
    },
    insert: async (row: Record<string, unknown>) => {
      if (table === "age_bucket_changes") db.audits.push(row);
      return { error: null };
    },
    maybeSingle: async () => {
      if (table === "profiles") {
        const id = filters.find(([col]) => col === "id")?.[1];
        if (id === "parent-1") {
          return { data: { account_role: db.role, parent_pin_hash: db.pinHash }, error: null };
        }
        return {
          data: {
            age_bucket: db.bucket,
            account_role: db.childRole,
            account_status: "active",
          },
          error: null,
        };
      }
      if (table === "parent_child") {
        return { data: db.linked ? { id: "link-1" } : null, error: null };
      }
      return { data: null, error: null };
    },
    then: (resolve: (value: unknown) => unknown) => {
      if (table === "profiles" && patch) db.updates.push(patch);
      if (table === "launchpad_learner_ventures" && patch && db.ventures[0]) {
        db.ventures[0].wrap_up_confirmed_at = patch.wrap_up_confirmed_at as Record<string, unknown>;
      }
      if (table === "launchpad_learner_ventures" && !patch) {
        return Promise.resolve({ data: db.ventures, error: null }).then(resolve);
      }
      return Promise.resolve({ data: null, error: null }).then(resolve);
    },
  };
  return api;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: query }),
}));

import { markLinkedChildAdult } from "@/lib/parent/mark-child-adult";
import { loadLaunchpadApprovalGate } from "@/lib/launchpad/parent-approval/server";

beforeEach(() => {
  db.userId = "parent-1";
  db.role = "parent_master";
  db.pinHash = HASH;
  db.linked = true;
  db.bucket = "teen_13_17";
  db.childRole = "child";
  db.updates = [];
  db.audits = [];
  db.ventures = [
    {
      id: "v1",
      wrap_up_confirmed_at: { "parent-approval-requested": "2026-12-01T00:00:00.000Z" },
    },
  ];
  db.pinMisses = 0;
});

describe("markLinkedChildAdult", () => {
  it("flips a linked teen when the PIN is right and records who did it", async () => {
    const result = await markLinkedChildAdult({ childId: "kid-1", pin: "1234" });
    expect(result.ok).toBe(true);
    expect(db.updates[0]).toMatchObject({ age_bucket: "adult_18_plus" });
    expect(db.audits[0]).toMatchObject({
      child_id: "kid-1",
      from_bucket: "teen_13_17",
      to_bucket: "adult_18_plus",
      changed_by: "parent-1",
    });
    expect(db.ventures[0]?.wrap_up_confirmed_at["parent-approval-yes"]).toEqual(expect.any(String));
  });

  it("refuses a wrong PIN and counts the miss", async () => {
    const result = await markLinkedChildAdult({ childId: "kid-1", pin: "0000" });
    expect(result.ok).toBe(false);
    expect(db.pinMisses).toBe(1);
    expect(db.updates).toEqual([]);
  });

  it("refuses a parent who is not linked", async () => {
    db.linked = false;
    const result = await markLinkedChildAdult({ childId: "kid-1", pin: "1234" });
    expect(result.ok).toBe(false);
    expect(db.updates).toEqual([]);
  });

  it("refuses a learner", async () => {
    db.userId = "kid-1";
    db.role = "child";
    const result = await markLinkedChildAdult({ childId: "kid-1", pin: "1234" });
    expect(result.ok).toBe(false);
    expect(db.updates).toEqual([]);
  });

  it("refuses under_13", async () => {
    db.bucket = "under_13";
    const result = await markLinkedChildAdult({ childId: "kid-1", pin: "1234" });
    expect(result.ok).toBe(false);
    expect(db.updates).toEqual([]);
  });
});

describe("Level 4 after the flip", () => {
  it("skips the stop once the bucket is adult_18_plus", async () => {
    db.userId = "kid-1";
    db.bucket = "adult_18_plus";
    const gate = await loadLaunchpadApprovalGate("dog-walking");
    expect(gate).toEqual({ applies: false, status: "none", needsParentEmail: false });
  });
});
