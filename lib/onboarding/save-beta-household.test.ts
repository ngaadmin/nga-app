/**
 * Combined parent + child save. Auth, database and mail are mocked.
 * Nothing here reaches Supabase.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BETA_TERMS_VERSION } from "@/lib/legal/beta-terms";
import { termsAcceptanceDetail } from "@/lib/legal/terms-consent";
import {
  BETA_PARENT_ALREADY_HAS_LEARNER_ERROR,
  BETA_PARENT_EMAIL_TAKEN_ERROR,
  BETA_SAVE_IN_PROGRESS_LOGIN_ERROR,
  BETA_SAVE_RETRY_PARENT_ERROR,
} from "@/lib/onboarding/beta-household-input";

const PARENT_ID = "parent-id";
const CHILD_ID = "child-id";
const PARENT_EMAIL = "parent@example.com";
const PARENT_PASS = "parentpass1";
const CHILD_PASS = "learner1";
const CHILD_USER = "kidstar";

type Op = { method: string; args: unknown[] };
type Call = { table: string; ops: Op[] };

const state = vi.hoisted(() => ({
  calls: [] as { table: string; ops: { method: string; args: unknown[] }[] }[],
  session: null as { id: string; email: string } | null,
  signIns: [] as string[],
  created: [] as { email?: string; password?: string; email_confirm?: boolean }[],
  deleted: [] as string[],
  deleteError: null as { message: string } | null,
  usernameTaken: false,
  existingParentId: null as string | null,
  links: [] as { child_id: string }[],
  childProfiles: [] as {
    id: string;
    username: string;
    account_role: string;
    curriculum_cohort: string;
  }[],
  existingChildEmail: "linked+retry@users.nextgenachievers.invalid",
  progress: [] as { userId: string; sessionId: string | null; payload: unknown }[],
  emails: [] as { type: string; recipientEmail: string }[],
}));

function respond(call: Call): { data: unknown; error: unknown } {
  const update = call.ops.find((op) => op.method === "update")?.args[0] as
    | Record<string, unknown>
    | undefined;
  const insert = call.ops.find((op) => op.method === "insert")?.args[0] as
    | Record<string, unknown>
    | undefined;
  const idEq = call.ops.find((op) => op.method === "eq" && op.args[0] === "id");
  const usernameEq = call.ops.find(
    (op) => op.method === "eq" && op.args[0] === "username",
  );

  if (call.table === "account_history") return { data: null, error: null };
  if (call.table === "parent_child" && insert) return { data: null, error: null };
  if (call.table === "parent_child") return { data: state.links, error: null };

  if (call.table === "profiles" && update) {
    const id = (idEq?.args[1] as string | undefined) ?? "updated";
    return {
      data: { id, username: update.username ?? null, ...update },
      error: null,
    };
  }
  if (call.table === "profiles" && insert) {
    return { data: { id: insert.id }, error: null };
  }
  if (call.table === "profiles" && call.ops.some((op) => op.method === "in")) {
    return { data: state.childProfiles, error: null };
  }
  if (call.table === "profiles" && usernameEq) {
    return {
      data: state.usernameTaken ? { id: "taken-user" } : null,
      error: null,
    };
  }
  if (call.table === "profiles" && idEq) {
    const id = idEq.args[1];
    if (id === PARENT_ID || id === state.existingParentId) {
      return {
        data: { id, account_role: "parent_master", username: "parentuser" },
        error: null,
      };
    }
    const signedIn = state.session;
    if (signedIn && id === signedIn.id && signedIn.id !== CHILD_ID) {
      return {
        data: { id, account_role: "parent_master", username: "busyparent" },
        error: null,
      };
    }
    return { data: null, error: null };
  }
  return { data: null, error: null };
}

function builder(table: string) {
  const call: Call = { table, ops: [] };
  state.calls.push(call);
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "eq", "in", "update", "insert", "delete"]) {
    chain[method] = (...args: unknown[]) => {
      call.ops.push({ method, args });
      return chain;
    };
  }
  chain.maybeSingle = async () => respond(call);
  chain.then = (
    resolve: (value: unknown) => unknown,
    reject: (reason: unknown) => unknown,
  ) => Promise.resolve(respond(call)).then(resolve, reject);
  return chain;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => builder(table),
    auth: {
      admin: {
        createUser: async (args: {
          email?: string;
          password?: string;
          email_confirm?: boolean;
        }) => {
          state.created.push(args);
          const id = args.email === PARENT_EMAIL ? PARENT_ID : CHILD_ID;
          return { data: { user: { id } }, error: null };
        },
        deleteUser: async (id: string) => {
          state.deleted.push(id);
          return { data: null, error: state.deleteError };
        },
        getUserById: async (id: string) => ({
          data: {
            user: {
              id,
              email:
                id === CHILD_ID ? state.existingChildEmail : PARENT_EMAIL,
            },
          },
          error: null,
        }),
      },
    },
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: state.session } }),
      signInWithPassword: async ({
        email,
        password,
      }: {
        email: string;
        password: string;
      }) => {
        state.signIns.push(email);
        const childEmail =
          state.created.find((row) => row.email !== PARENT_EMAIL)?.email ??
          state.existingChildEmail;
        if (email === PARENT_EMAIL && password === PARENT_PASS) {
          state.session = { id: PARENT_ID, email };
          return { data: { user: state.session }, error: null };
        }
        if (email === childEmail && password === CHILD_PASS) {
          state.session = { id: CHILD_ID, email };
          return { data: { user: state.session }, error: null };
        }
        return { data: { user: null }, error: { message: "invalid" } };
      },
      signOut: async () => {
        state.session = null;
      },
    },
  }),
}));

vi.mock("@/lib/onboarding/parent-master-lookup", () => ({
  findAuthUserIdByEmail: vi.fn(async () => state.existingParentId),
}));

vi.mock("@/lib/onboarding/learner-progress", () => ({
  saveLearnerProgressForUser: vi.fn(async (userId: string, payload: unknown) => {
    state.progress.push({
      userId,
      sessionId: state.session?.id ?? null,
      payload,
    });
    return { ok: true };
  }),
}));

vi.mock("@/lib/email/resend-client", () => ({
  sendOnboardingEmail: vi.fn(async (input: { type: string; recipientEmail: string }) => {
    state.emails.push(input);
    return { success: true, simulated: true };
  }),
}));

import { saveBetaHousehold } from "@/lib/onboarding/save-beta-household";

const progress = {
  schemaVersion: 1,
  academyProgress: [{ id: 1, status: "completed" }],
  wallet: null,
  skillProgress: null,
  vaultProfile: null,
  vaultSession: null,
};

function historyInserts(): Record<string, unknown>[] {
  return state.calls
    .filter((call) => call.table === "account_history")
    .flatMap((call) =>
      call.ops
        .filter((op) => op.method === "insert")
        .map((op) => op.args[0] as Record<string, unknown>),
    );
}

function input(overrides: Record<string, unknown> = {}) {
  return {
    parentEmail: PARENT_EMAIL,
    parentPassword: PARENT_PASS,
    termsAccepted: true,
    childUsername: CHILD_USER,
    childPassword: CHILD_PASS,
    cohort: "explorer",
    birthYear: new Date().getFullYear() - 12 - 1,
    progress,
    ...overrides,
  };
}

beforeEach(() => {
  state.calls = [];
  state.session = null;
  state.signIns = [];
  state.created = [];
  state.deleted = [];
  state.deleteError = null;
  state.usernameTaken = false;
  state.existingParentId = null;
  state.links = [];
  state.childProfiles = [];
  state.existingChildEmail = "linked+retry@users.nextgenachievers.invalid";
  state.progress = [];
  state.emails = [];
});

describe("saveBetaHousehold", () => {
  it("creates the parent and child, writes guest progress onto the child, and signs in as the child", async () => {
    const result = await saveBetaHousehold(input());

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.account.accountRole).toBe("child");
    expect(result.account.userId).toBe(CHILD_ID);
    expect(result.account.userId).not.toBe(PARENT_ID);
    expect(result.progressSaved).toBe(true);
    expect(historyInserts()).toEqual([
      expect.objectContaining({
        profile_id: PARENT_ID,
        title: "Agreed to the Terms and Privacy Policy",
        detail: termsAcceptanceDetail({ betaTermsVersion: BETA_TERMS_VERSION }),
      }),
    ]);

    expect(state.created).toHaveLength(2);
    expect(state.created[0]).toMatchObject({
      email: PARENT_EMAIL,
      email_confirm: true,
    });
    expect(state.created[1]?.email).toMatch(
      /^linked\+.+@users\.nextgenachievers\.invalid$/,
    );
    expect(state.created[1]?.email_confirm).toBe(true);

    const childProfile = state.calls.find(
      (call) =>
        call.table === "profiles" &&
        call.ops.some(
          (op) =>
            op.method === "update" &&
            (op.args[0] as { account_role?: string }).account_role === "child",
        ),
    );
    expect(childProfile).toBeTruthy();
    const childWrite = childProfile?.ops.find((op) => op.method === "update")
      ?.args[0] as Record<string, unknown>;
    expect(childWrite.age_bucket).toBe("under_13");
    expect(childWrite).not.toHaveProperty("birth_year");
    expect(childWrite).not.toHaveProperty("birthYear");
    expect(JSON.stringify(childWrite)).not.toContain(
      String(new Date().getFullYear() - 12 - 1),
    );
    const link = state.calls.find(
      (call) =>
        call.table === "parent_child" &&
        call.ops.some((op) => op.method === "insert"),
    );
    expect(link?.ops.find((op) => op.method === "insert")?.args[0]).toMatchObject({
      parent_id: PARENT_ID,
      child_id: CHILD_ID,
    });

    expect(state.signIns).toEqual([state.created[1]?.email]);
    expect(state.signIns).not.toContain(PARENT_EMAIL);
    expect(state.session).toMatchObject({ id: CHILD_ID });
    expect(state.progress).toEqual([
      expect.objectContaining({
        userId: CHILD_ID,
        sessionId: CHILD_ID,
      }),
    ]);
    expect(state.progress[0]?.userId).not.toBe(PARENT_ID);
    expect(
      (state.progress[0]?.payload as { academyProgress?: { id: number }[] })
        .academyProgress?.[0]?.id,
    ).toBe(1);
    expect(state.emails).toEqual([
      expect.objectContaining({ type: "PARENT_WELCOME", recipientEmail: PARENT_EMAIL }),
      expect.objectContaining({ type: "PARENT_EMAIL_VERIFY", recipientEmail: PARENT_EMAIL }),
    ]);
    expect(state.deleted).toEqual([]);
    const flagged = state.calls.filter(
      (call) =>
        call.table === "profiles" &&
        call.ops.some(
          (op) =>
            op.method === "update" &&
            (op.args[0] as { beta_tester?: boolean }).beta_tester === true,
        ),
    );
    const flaggedIds = flagged.map(
      (call) => call.ops.find((op) => op.method === "eq" && op.args[0] === "id")?.args[1],
    );
    expect(flaggedIds).toEqual(expect.arrayContaining([PARENT_ID, CHILD_ID]));
  });

  it("rolls the new parent back when the learner cannot be created", async () => {
    state.usernameTaken = true;
    const result = await saveBetaHousehold(input());
    expect(result).toEqual({
      success: false,
      error: "That username is already taken. Try adding a favorite number!",
    });
    expect(state.created.map((row) => row.email)).toEqual([PARENT_EMAIL]);
    expect(state.deleted).toEqual([PARENT_ID]);
    expect(state.signIns).toEqual([]);
    expect(state.progress).toEqual([]);
    expect(state.session).toBeNull();
  });

  it("keeps a way to retry when the new parent cannot be removed", async () => {
    state.usernameTaken = true;
    state.deleteError = { message: "still there" };
    const result = await saveBetaHousehold(input());
    expect(result).toEqual({
      success: false,
      error: BETA_SAVE_RETRY_PARENT_ERROR,
    });
    expect(state.deleted).toEqual([PARENT_ID]);
    expect(state.session).toBeNull();
  });

  it("resumes an existing parent with no learner and still signs in as the child", async () => {
    state.existingParentId = PARENT_ID;
    const result = await saveBetaHousehold(input());
    expect(result.success).toBe(true);
    expect(state.created.map((row) => row.email)).toEqual([
      expect.stringMatching(/^linked\+/),
    ]);
    expect(state.deleted).toEqual([]);
    expect(state.signIns[0]).toBe(PARENT_EMAIL);
    expect(state.signIns.at(-1)).toMatch(/^linked\+/);
    expect(state.session?.id).toBe(CHILD_ID);
    expect(state.progress[0]).toMatchObject({ userId: CHILD_ID, sessionId: CHILD_ID });
    expect(state.emails).toEqual([
      expect.objectContaining({ type: "PARENT_EMAIL_VERIFY", recipientEmail: PARENT_EMAIL }),
    ]);
    expect(historyInserts()).toEqual([
      expect.objectContaining({
        profile_id: PARENT_ID,
        detail: termsAcceptanceDetail({ betaTermsVersion: BETA_TERMS_VERSION }),
      }),
    ]);
  });

  it("signs into the existing learner on a retry instead of creating another", async () => {
    state.existingParentId = PARENT_ID;
    state.links = [{ child_id: CHILD_ID }];
    state.childProfiles = [
      {
        id: CHILD_ID,
        username: CHILD_USER,
        account_role: "child",
        curriculum_cohort: "pathfinder",
      },
    ];
    const result = await saveBetaHousehold(input({ cohort: "explorer" }));
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.account.userId).toBe(CHILD_ID);
    expect(result.account.curriculumCohort).toBe("pathfinder");
    expect(result.account.accountRole).toBe("child");
    expect(state.created).toEqual([]);
    expect(state.session?.id).toBe(CHILD_ID);
    expect(state.progress[0]?.userId).toBe(CHILD_ID);
  });

  it("does not switch a parent who already has a learner into that profile", async () => {
    state.existingParentId = PARENT_ID;
    state.links = [{ child_id: "other-child" }];
    state.childProfiles = [
      {
        id: "other-child",
        username: "otherkid",
        account_role: "child",
        curriculum_cohort: "explorer",
      },
    ];
    const result = await saveBetaHousehold(input());
    expect(result).toEqual({
      success: false,
      error: BETA_PARENT_ALREADY_HAS_LEARNER_ERROR,
    });
    expect(state.created).toEqual([]);
    expect(state.session).toBeNull();
    expect(state.progress).toEqual([]);
    expect(historyInserts()).toEqual([]);
  });

  it("refuses a wrong password for an existing email", async () => {
    state.existingParentId = PARENT_ID;
    const result = await saveBetaHousehold(input({ parentPassword: "not-the-password" }));
    expect(result).toEqual({ success: false, error: BETA_PARENT_EMAIL_TAKEN_ERROR });
    expect(state.created).toEqual([]);
    expect(state.session).toBeNull();
  });

  it("does not switch a browser that is already signed in", async () => {
    state.session = { id: "busy-parent", email: PARENT_EMAIL };
    const result = await saveBetaHousehold(input());
    expect(result).toEqual({
      success: false,
      error: BETA_SAVE_IN_PROGRESS_LOGIN_ERROR,
    });
    expect(state.created).toEqual([]);
    expect(state.signIns).toEqual([]);
    expect(state.session?.id).toBe("busy-parent");
  });

  it("rejects a missing terms tick before creating anyone", async () => {
    const result = await saveBetaHousehold(input({ termsAccepted: false }));
    expect(result.success).toBe(false);
    expect(state.created).toEqual([]);
  });

  it("rejects a missing learner birth year before creating anyone", async () => {
    const result = await saveBetaHousehold(input({ birthYear: undefined }));
    expect(result.success).toBe(false);
    expect(state.created).toEqual([]);
  });

  it("stores teen_13_17 for a 16 year old and still does not keep the birth year", async () => {
    const birthYear = new Date().getFullYear() - 16 - 1;
    const result = await saveBetaHousehold(input({ birthYear, cohort: "maverick" }));
    expect(result.success).toBe(true);
    const childWrite = state.calls
      .filter((call) => call.table === "profiles")
      .flatMap((call) => call.ops.filter((op) => op.method === "update"))
      .map((op) => op.args[0] as Record<string, unknown>)
      .find((row) => row.account_role === "child");
    expect(childWrite?.age_bucket).toBe("teen_13_17");
    expect(JSON.stringify(childWrite)).not.toContain(String(birthYear));
  });
});
