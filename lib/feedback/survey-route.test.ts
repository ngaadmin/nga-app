import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  getUser: vi.fn(),
  profile: vi.fn(),
  insert: vi.fn(),
  createAdmin: vi.fn(),
  parentLink: vi.fn(),
  parentProfile: vi.fn(),
  adminInsert: vi.fn(),
  adminGetUserById: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: mocks.claims, getUser: mocks.getUser },
    from: (table: string) => ({
      select: () => ({
        eq: (column: string) => ({
          maybeSingle: () =>
            table === "profiles" && column === "id"
              ? mocks.profile()
              : Promise.resolve({ data: null, error: { message: "unexpected read" } }),
        }),
      }),
      insert: mocks.insert,
    }),
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => mocks.createAdmin(),
}));

import { POST } from "@/app/api/beta-survey/route";

let ip = 0;

const answers = {
  returnLikelihood: "somewhat_likely",
  academy: "great",
  launchpad: "okay",
  vault: "needs_work",
  vaultFollowUp: "Jars were unclear",
  quoteConsent: true,
};

function post(body: unknown) {
  ip += 1;
  return POST(
    new Request("http://localhost/api/beta-survey", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "localhost",
        "x-forwarded-for": `10.2.0.${ip}`,
      },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.claims.mockResolvedValue({ data: null });
  mocks.getUser.mockResolvedValue({ data: { user: null } });
  mocks.profile.mockResolvedValue({ data: null, error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.parentLink.mockResolvedValue({ data: null, error: null });
  mocks.parentProfile.mockResolvedValue({ data: null, error: null });
  mocks.adminInsert.mockResolvedValue({ error: null });
  mocks.adminGetUserById.mockResolvedValue({ data: { user: null }, error: null });
  mocks.createAdmin.mockImplementation(() => ({
    auth: { admin: { getUserById: mocks.adminGetUserById } },
    from: (table: string) => ({
      select: () => ({
        eq: (column: string, value: string) => ({
          maybeSingle: () => {
            if (table === "parent_child" && column === "child_id") return mocks.parentLink(value);
            if (table === "profiles" && column === "id") return mocks.parentProfile(value);
            return Promise.resolve({ data: null, error: { message: "unexpected admin read" } });
          },
        }),
      }),
      insert: mocks.adminInsert,
    }),
  }));
});

describe("POST /api/beta-survey", () => {
  it("stores a guest invite email and no user id", async () => {
    const res = await post({ ...answers, email: "Guest@Example.com" });
    expect(res.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: null,
        email: "guest@example.com",
        return_likelihood: "somewhat_likely",
        area_vault: "needs_work",
        area_vault_follow_up: "Jars were unclear",
        quote_consent: true,
      }),
    );
    expect(mocks.adminInsert).not.toHaveBeenCalled();
  });

  it("rejects an unsigned guest survey with no email", async () => {
    const res = await post({ ...answers, email: "" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      accepted: false,
      error: "Enter a valid email address.",
    });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("stores a signed-in parent survey without a typed email", async () => {
    mocks.claims.mockResolvedValue({
      data: { claims: { sub: "user-1", email: "Parent@Example.com" } },
    });
    mocks.getUser.mockResolvedValue({
      data: { user: { email: "Parent@Example.com" } },
    });
    mocks.profile.mockResolvedValue({ data: { account_role: "parent_master" }, error: null });
    const res = await post(answers);
    expect(res.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        email: "parent@example.com",
      }),
    );
  });

  it("attributes a signed-in learner to the parent and never stores the learner id", async () => {
    mocks.claims.mockResolvedValue({
      data: { claims: { sub: "kid-1", email: "kid@example.com" } },
    });
    mocks.profile.mockResolvedValue({ data: { account_role: "child" }, error: null });
    mocks.parentLink.mockResolvedValue({ data: { parent_id: "parent-9" }, error: null });
    mocks.parentProfile.mockResolvedValue({
      data: { account_role: "parent_master" },
      error: null,
    });
    mocks.adminGetUserById.mockResolvedValue({
      data: { user: { email: "Parent@Home.com" } },
      error: null,
    });
    const res = await post({ ...answers, email: "kid@example.com" });
    expect(res.status).toBe(200);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.adminInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "parent-9",
        email: "parent@home.com",
        quote_consent: true,
      }),
    );
    const stored = JSON.stringify(mocks.adminInsert.mock.calls);
    expect(stored).not.toContain("kid-1");
    expect(stored).not.toContain("kid@example.com");
  });

  it("rejects a survey that skips a required answer", async () => {
    const res = await post({ returnLikelihood: "very_likely" });
    expect(res.status).toBe(400);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("stores No as false and rejects anything that is not a boolean", async () => {
    const no = await post({ ...answers, quoteConsent: false, email: "guest@example.com" });
    expect(no.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ quote_consent: false }));
    expect(mocks.insert.mock.calls[0]?.[0]).not.toHaveProperty("praise_consent");

    const missing = await post({ ...answers, quoteConsent: undefined });
    const text = await post({ ...answers, quoteConsent: "no" });
    expect(missing.status).toBe(400);
    expect(text.status).toBe(400);
    expect(await missing.json()).toEqual({
      accepted: false,
      error: "Choose an answer to continue.",
    });
    expect(mocks.insert).toHaveBeenCalledTimes(1);
  });

  it("accepts the previous field name and writes only quote_consent", async () => {
    const legacy = await post({
      returnLikelihood: "somewhat_likely",
      academy: "great",
      launchpad: "okay",
      vault: "needs_work",
      vaultFollowUp: "Jars were unclear",
      praiseConsent: false,
      email: "guest@example.com",
    });
    expect(legacy.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ quote_consent: false }));
    expect(mocks.insert.mock.calls[0]?.[0]).not.toHaveProperty("praise_consent");

    const preferred = await post({
      ...answers,
      quoteConsent: true,
      praiseConsent: false,
      email: "guest@example.com",
    });
    expect(preferred.status).toBe(200);
    expect(mocks.insert).toHaveBeenLastCalledWith(expect.objectContaining({ quote_consent: true }));
  });
});
