/**
 * Learner-first beta save. Auth, database and mail are mocked.
 * Nothing here reaches Supabase.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BETA_SAVE_IN_PROGRESS_LOGIN_ERROR } from "@/lib/onboarding/beta-household-input";

const CHILD_ID = "child-id";
const PARENT_EMAIL = "parent@example.com";
const CHILD_PASS = "learner1";
const CHILD_USER = "Pinda1";

const state = vi.hoisted(() => ({
  session: null as { id: string; email: string } | null,
  created: [] as { email?: string; password?: string }[],
  deleted: [] as string[],
  usernameTaken: false,
  emails: [] as { type: string; recipientEmail: string }[],
  invites: [] as Record<string, unknown>[],
  progress: [] as { userId: string }[],
  profileUpdates: [] as Record<string, unknown>[],
}));

function builder(table: string) {
  const ops: { method: string; args: unknown[] }[] = [];
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "eq", "in", "update", "insert", "delete"]) {
    chain[method] = (...args: unknown[]) => {
      ops.push({ method, args });
      return chain;
    };
  }
  const respond = () => {
    const update = ops.find((op) => op.method === "update")?.args[0] as
      | Record<string, unknown>
      | undefined;
    const insert = ops.find((op) => op.method === "insert")?.args[0] as
      | Record<string, unknown>
      | undefined;
    const usernameEq = ops.find(
      (op) => op.method === "eq" && op.args[0] === "username",
    );
    if (table === "profiles" && update) {
      state.profileUpdates.push(update);
      return {
        data: { id: CHILD_ID, username: update.username ?? CHILD_USER, ...update },
        error: null,
      };
    }
    if (table === "profiles" && insert) {
      return { data: { id: insert.id }, error: null };
    }
    if (table === "profiles" && usernameEq) {
      return { data: state.usernameTaken ? { id: "taken" } : null, error: null };
    }
    if (table === "profiles") {
      return {
        data: state.session
          ? { id: state.session.id, account_role: "parent_master" }
          : null,
        error: null,
      };
    }
    return { data: null, error: null };
  };
  chain.maybeSingle = async () => respond();
  chain.then = (
    resolve: (value: unknown) => unknown,
    reject: (reason: unknown) => unknown,
  ) => Promise.resolve(respond()).then(resolve, reject);
  return chain;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => builder(table),
    auth: {
      admin: {
        createUser: async (args: { email?: string; password?: string }) => {
          state.created.push(args);
          return { data: { user: { id: CHILD_ID } }, error: null };
        },
        deleteUser: async (id: string) => {
          state.deleted.push(id);
          return { data: null, error: null };
        },
      },
    },
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: state.session } }),
      signInWithPassword: async ({ email }: { email: string }) => {
        state.session = { id: CHILD_ID, email };
        return { data: { user: state.session }, error: null };
      },
      signOut: async () => {
        state.session = null;
      },
    },
  }),
}));

vi.mock("@/lib/onboarding/issue-guardian-signup-email", () => ({
  issueGuardianSignupEmail: vi.fn(async (input: Record<string, unknown>) => {
    state.invites.push(input);
    return { ok: true };
  }),
}));

vi.mock("@/lib/parent-email/actions", () => ({
  issueSignupParentEmailVerification: vi.fn(async () => undefined),
}));

vi.mock("@/lib/onboarding/learner-progress", () => ({
  saveLearnerProgressForUser: vi.fn(async (userId: string) => {
    state.progress.push({ userId });
    return { ok: true };
  }),
}));

import { saveBetaLearnerInvite } from "@/lib/onboarding/save-beta-learner-invite";
import { issueSignupParentEmailVerification } from "@/lib/parent-email/actions";

function input(overrides: Record<string, unknown> = {}) {
  return {
    parentEmail: PARENT_EMAIL,
    childUsername: CHILD_USER,
    childPassword: CHILD_PASS,
    cohort: "pathfinder",
    birthYear: new Date().getFullYear() - 16 - 1,
    progress: {
      schemaVersion: 1,
      academyProgress: [{ id: 1, status: "completed" }],
      wallet: null,
      skillProgress: null,
      vaultProfile: null,
      vaultSession: null,
    },
    ...overrides,
  };
}

beforeEach(() => {
  state.session = null;
  state.created = [];
  state.deleted = [];
  state.usernameTaken = false;
  state.emails = [];
  state.invites = [];
  state.progress = [];
  state.profileUpdates = [];
});

describe("saveBetaLearnerInvite", () => {
  it("creates the learner, emails the parent invite, and does not need a parent password", async () => {
    const result = await saveBetaLearnerInvite(input());
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.account.accountRole).toBe("child");
    expect(result.account.username).toBe(CHILD_USER);
    expect(result.account.accountStatus).toBe("active");
    expect(state.created).toHaveLength(1);
    expect(state.invites).toEqual([
      expect.objectContaining({
        childId: CHILD_ID,
        username: CHILD_USER,
        parentEmail: PARENT_EMAIL,
        cohort: "pathfinder",
        inviteParent: true,
      }),
    ]);
    expect(issueSignupParentEmailVerification).toHaveBeenCalledWith(
      CHILD_ID,
      PARENT_EMAIL,
    );
    expect(state.progress).toEqual([{ userId: CHILD_ID }]);
    expect(state.session?.id).toBe(CHILD_ID);
    expect(state.profileUpdates[0]).toMatchObject({
      age_bucket: "teen_13_17",
      parent_approval_required: false,
    });
    expect(state.profileUpdates[0]).not.toHaveProperty("birth_year");
    expect(JSON.stringify(state.profileUpdates[0])).not.toContain(
      String(new Date().getFullYear() - 16 - 1),
    );
  });

  it("holds under 13 accounts for parent approval and still sends the invite", async () => {
    const result = await saveBetaLearnerInvite(
      input({
        cohort: "explorer",
        birthYear: new Date().getFullYear() - 12 - 1,
      }),
    );
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.account.accountStatus).toBe("pending_consent");
    expect(state.invites[0]).toMatchObject({
      cohort: "explorer",
      consent: "vpc",
      inviteParent: true,
    });
    expect(state.profileUpdates[0]).toMatchObject({
      age_bucket: "under_13",
      parent_approval_required: true,
      account_status: "pending_consent",
    });
    expect(state.progress).toEqual([]);
  });

  it("keeps a 16 year old active even on the Explorer track, and Level 4 still uses teen_13_17", async () => {
    const result = await saveBetaLearnerInvite(
      input({
        cohort: "explorer",
        birthYear: new Date().getFullYear() - 16 - 1,
      }),
    );
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.account.accountStatus).toBe("active");
    expect(state.profileUpdates[0]).toMatchObject({
      age_bucket: "teen_13_17",
      parent_approval_required: false,
    });
  });

  it("rejects a missing birth year before creating anyone", async () => {
    const result = await saveBetaLearnerInvite(input({ birthYear: undefined }));
    expect(result.success).toBe(false);
    expect(state.created).toEqual([]);
  });

  it("rejects a missing parent email before creating anyone", async () => {
    const result = await saveBetaLearnerInvite(input({ parentEmail: "" }));
    expect(result.success).toBe(false);
    expect(state.created).toEqual([]);
    expect(state.invites).toEqual([]);
  });

  it("does not switch a browser that is already signed in", async () => {
    state.session = { id: "busy-parent", email: PARENT_EMAIL };
    const result = await saveBetaLearnerInvite(input());
    expect(result).toEqual({
      success: false,
      error: BETA_SAVE_IN_PROGRESS_LOGIN_ERROR,
    });
    expect(state.created).toEqual([]);
  });
});
