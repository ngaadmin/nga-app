/**
 * Level 4 email-only resend. Auth, database, and mail are mocked.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copyMatrix } from "@/constants/copyMatrix";

vi.mock("server-only", () => ({}));

const CHILD_ID = "child-id";
const PARENT_ID = "parent-id";
const PARENT_EMAIL = "parent@example.com";

const state = vi.hoisted(() => ({
  userId: "child-id" as string | null,
  bucket: "teen_13_17" as string | null,
  parentId: "parent-id" as string | null,
  parentEmail: "parent@example.com" as string | null,
  childEmail: "kid@users.nextgenachievers.invalid" as string | null,
  reach: {
    id: "reach-1",
    parent_id: "parent-id",
    child_id: null as string | null,
    email: "parent@example.com",
    status: "unverified" as "unverified" | "verified" | "bounced",
    last_sent_at: null as string | null,
    attempt_count: 0,
    locked_until: null as string | null,
  } as Record<string, unknown> | null,
  updates: [] as Record<string, unknown>[],
  authEmailUpdates: [] as { id: string; email: string }[],
  sent: [] as string[],
  passwordChecks: 0,
}));

function builder(table: string) {
  const ops: { method: string; args: unknown[] }[] = [];
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "eq", "in", "update", "insert"]) {
    chain[method] = (...args: unknown[]) => {
      ops.push({ method, args });
      return chain;
    };
  }
  const respond = () => {
    const update = ops.find((op) => op.method === "update")?.args[0] as
      | Record<string, unknown>
      | undefined;
    if (table === "profiles") {
      return {
        data: {
          account_role: "child",
          account_status: "active",
          age_bucket: state.bucket,
          username: "kidstar",
        },
        error: null,
      };
    }
    if (table === "parent_child") {
      return {
        data: state.parentId ? { parent_id: state.parentId } : null,
        error: null,
      };
    }
    if (table === "parent_email_reach" && update) {
      state.updates.push(update);
      state.reach = { ...(state.reach ?? {}), ...update };
      return { data: { id: "reach-1" }, error: null };
    }
    if (table === "parent_email_reach") {
      return { data: state.reach, error: null };
    }
    if (table === "parent_email_sends") return { data: null, error: null };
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
        getUserById: async (id: string) => ({
          data: {
            user: {
              id,
              email: id === PARENT_ID ? state.parentEmail : state.childEmail,
            },
          },
          error: null,
        }),
        updateUserById: async (id: string, patch: { email: string }) => {
          state.authEmailUpdates.push({ id, email: patch.email });
          return { data: { user: { id } }, error: null };
        },
      },
    },
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: state.userId ? { id: state.userId } : null },
      }),
    },
  }),
}));

vi.mock("@/lib/email/resend-client", () => ({
  sendOnboardingEmail: vi.fn(async (input: { recipientEmail: string }) => {
    state.sent.push(input.recipientEmail);
    return { success: true, id: "mail-1" };
  }),
}));

vi.mock("@/lib/onboarding/parent-master-lookup", () => ({
  findAuthUserIdByEmail: vi.fn(async () => null),
}));

vi.mock("@/lib/supabase/keys", () => ({
  getSupabaseUrl: () => "https://example.supabase.co",
  getSupabaseAnonKey: () => "anon",
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      signInWithPassword: async () => {
        state.passwordChecks += 1;
        return { data: { user: null, session: null }, error: { message: "no" } };
      },
      signOut: async () => undefined,
    },
  }),
}));

import { submitParentEmail } from "@/lib/parent-email/actions";

beforeEach(() => {
  state.userId = CHILD_ID;
  state.bucket = "teen_13_17";
  state.parentId = PARENT_ID;
  state.parentEmail = PARENT_EMAIL;
  state.childEmail = "kid@users.nextgenachievers.invalid";
  state.reach = {
    id: "reach-1",
    parent_id: PARENT_ID,
    child_id: null,
    email: PARENT_EMAIL,
    status: "unverified",
    last_sent_at: null,
    attempt_count: 0,
    locked_until: null,
  };
  state.updates = [];
  state.authEmailUpdates = [];
  state.sent = [];
  state.passwordChecks = 0;
});

describe("submitParentEmail Level 4", () => {
  it("resends an unverified parent email without a parent password", async () => {
    const result = await submitParentEmail({
      email: PARENT_EMAIL,
      placement: "approval",
    });
    expect(result).toEqual({
      ok: true,
      notice: copyMatrix.parentEmailReach.saved,
    });
    expect(state.passwordChecks).toBe(0);
    expect(state.sent).toEqual([PARENT_EMAIL]);
    expect(state.authEmailUpdates).toEqual([]);
  });

  it("updates an unverified parent email on Level 4 without changing the parent login", async () => {
    const result = await submitParentEmail({
      email: "new-parent@example.com",
      placement: "approval",
    });
    expect(result.ok).toBe(true);
    expect(state.passwordChecks).toBe(0);
    expect(state.sent).toEqual(["new-parent@example.com"]);
    expect(state.updates[0]).toMatchObject({ email: "new-parent@example.com" });
    expect(state.authEmailUpdates).toEqual([]);
  });

  it("does not overwrite a verified parent email from Level 4", async () => {
    state.reach = { ...(state.reach ?? {}), status: "verified" };
    const result = await submitParentEmail({
      email: "other-parent@example.com",
      placement: "approval",
    });
    expect(result).toEqual({
      ok: false,
      error: copyMatrix.parentEmailReach.verifiedLocked,
    });
    expect(state.sent).toEqual([]);
    expect(state.authEmailUpdates).toEqual([]);
  });

  it("still requires the parent password on Settings", async () => {
    const result = await submitParentEmail({
      email: "new-parent@example.com",
      placement: "settings",
    });
    expect(result).toEqual({
      ok: false,
      error: copyMatrix.parentEmailReach.passwordError,
    });
    expect(state.sent).toEqual([]);
    expect(state.authEmailUpdates).toEqual([]);
  });
});
