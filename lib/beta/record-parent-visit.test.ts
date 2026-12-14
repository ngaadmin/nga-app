import { describe, expect, it, vi } from "vitest";
import {
  BETA_PARENT_VISIT_THROTTLE_MS,
  planBetaParentVisit,
  recordParentBetaVisit,
  type BetaParentVisitInsert,
  type BetaVisitStore,
} from "@/lib/beta/record-parent-visit";

const PARENT = "parent-9";
const CHILD = "child-9";
const NOW = new Date("2026-12-14T03:00:00.000Z");

function store(overrides: Partial<BetaVisitStore> = {}): BetaVisitStore & {
  inserts: BetaParentVisitInsert[];
  touches: { parentId: string; lastSeenAt: string }[];
} {
  const inserts: BetaParentVisitInsert[] = [];
  const touches: { parentId: string; lastSeenAt: string }[] = [];
  return {
    inserts,
    touches,
    loadActor: async () => ({ role: "parent_master", betaTester: true }),
    loadParentIdForChild: async () => PARENT,
    loadEmail: async () => "Parent@Example.com",
    loadLastSeen: async () => null,
    insert: async (row) => {
      inserts.push(row);
    },
    touch: async (parentId, lastSeenAt) => {
      touches.push({ parentId, lastSeenAt });
    },
    now: () => NOW,
    ...overrides,
  };
}

describe("planBetaParentVisit", () => {
  it("inserts the parent row on the first visit", () => {
    const plan = planBetaParentVisit({
      parentId: PARENT,
      parentEmail: "Parent@Example.com",
      source: "parent_sign_in",
      existingLastSeenAt: null,
      now: NOW,
    });
    expect(plan).toEqual({
      action: "insert",
      row: {
        user_id: PARENT,
        email: "parent@example.com",
        first_opened_at: NOW.toISOString(),
        last_seen_at: NOW.toISOString(),
        source: "parent_sign_in",
      },
    });
  });

  it("throttles a second visit inside the hour", () => {
    const seen = new Date(NOW.getTime() - BETA_PARENT_VISIT_THROTTLE_MS + 1).toISOString();
    expect(
      planBetaParentVisit({
        parentId: PARENT,
        parentEmail: "parent@example.com",
        source: "child_app_open",
        existingLastSeenAt: seen,
        now: NOW,
      }).action,
    ).toBe("throttle");
  });

  it("updates only last_seen_at once the hour has passed", () => {
    const seen = new Date(NOW.getTime() - BETA_PARENT_VISIT_THROTTLE_MS).toISOString();
    expect(
      planBetaParentVisit({
        parentId: PARENT,
        parentEmail: "parent@example.com",
        source: "parent_sign_in",
        existingLastSeenAt: seen,
        now: NOW,
      }),
    ).toEqual({ action: "touch", user_id: PARENT, last_seen_at: NOW.toISOString() });
  });
});

describe("recordParentBetaVisit", () => {
  it("records a flagged parent on sign-in", async () => {
    const db = store();
    const plan = await recordParentBetaVisit(
      { actorId: PARENT, source: "parent_sign_in" },
      db,
    );
    expect(plan.action).toBe("insert");
    expect(db.inserts).toHaveLength(1);
    expect(db.inserts[0]?.user_id).toBe(PARENT);
    expect(db.touches).toEqual([]);
  });

  it("does not write again inside the hour", async () => {
    const db = store({
      loadLastSeen: async () => new Date(NOW.getTime() - 30 * 60 * 1000).toISOString(),
    });
    const plan = await recordParentBetaVisit(
      { actorId: PARENT, source: "parent_sign_in" },
      db,
    );
    expect(plan.action).toBe("throttle");
    expect(db.inserts).toEqual([]);
    expect(db.touches).toEqual([]);
  });

  it("touches last_seen_at only, after an hour", async () => {
    const db = store({
      loadLastSeen: async () => new Date(NOW.getTime() - 2 * 60 * 60 * 1000).toISOString(),
    });
    await recordParentBetaVisit({ actorId: PARENT, source: "parent_sign_in" }, db);
    expect(db.inserts).toEqual([]);
    expect(db.touches).toEqual([{ parentId: PARENT, lastSeenAt: NOW.toISOString() }]);
  });

  it("stores the parent when a flagged child opens the app, and never the child", async () => {
    const db = store({
      loadActor: async (actorId) => {
        expect(actorId).toBe(CHILD);
        return { role: "child", betaTester: true };
      },
    });
    await recordParentBetaVisit({ actorId: CHILD, source: "child_app_open" }, db);
    const row = db.inserts[0];
    expect(row?.user_id).toBe(PARENT);
    expect(row?.email).toBe("parent@example.com");
    expect(row?.source).toBe("child_app_open");
    const saved = JSON.stringify(db.inserts);
    expect(saved).not.toContain(CHILD);
    expect(saved).not.toContain("username");
    expect(saved).not.toContain("child_id");
    expect(saved).not.toContain("activity");
    expect(row && "username" in row).toBe(false);
  });

  it("skips a child who is not a beta tester, a guest id, and a child with no parent", async () => {
    const unflagged = store({
      loadActor: async () => ({ role: "child", betaTester: false }),
    });
    expect(
      (await recordParentBetaVisit({ actorId: CHILD, source: "child_app_open" }, unflagged)).action,
    ).toBe("skip");
    expect(unflagged.inserts).toEqual([]);

    const guest = store();
    expect((await recordParentBetaVisit({ actorId: "  ", source: "child_app_open" }, guest)).action).toBe(
      "skip",
    );
    expect(guest.loadActor).toBeTypeOf("function");
    expect(guest.inserts).toEqual([]);

    const unlinked = store({
      loadActor: async () => ({ role: "child", betaTester: true }),
      loadParentIdForChild: async () => null,
    });
    expect(
      (await recordParentBetaVisit({ actorId: CHILD, source: "child_app_open" }, unlinked)).action,
    ).toBe("skip");
    expect(unlinked.inserts).toEqual([]);
  });

  it("does not record a parent opening the app as a child visit", async () => {
    const db = store();
    const loadParent = vi.fn(async () => PARENT);
    db.loadParentIdForChild = loadParent;
    expect(
      (await recordParentBetaVisit({ actorId: PARENT, source: "child_app_open" }, db)).action,
    ).toBe("skip");
    expect(loadParent).not.toHaveBeenCalled();
    expect(db.inserts).toEqual([]);
  });
});
