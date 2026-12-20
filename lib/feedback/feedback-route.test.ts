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

import { POST } from "@/app/api/feedback/route";

let ip = 0;

function post(body: unknown, headers: Record<string, string> = {}) {
  ip += 1;
  return POST(
    new Request("http://localhost/api/feedback", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "localhost",
        "x-forwarded-for": `10.0.0.${ip}`,
        "user-agent": "TestAgent/1.0",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function adminClient() {
  return {
    auth: { admin: { getUserById: mocks.adminGetUserById } },
    from: (table: string) => ({
      select: () => ({
        eq: (column: string, value: string) => ({
          maybeSingle: () => {
            if (table === "parent_child" && column === "child_id") {
              return mocks.parentLink(value);
            }
            if (table === "profiles" && column === "id") return mocks.parentProfile(value);
            return Promise.resolve({ data: null, error: { message: "unexpected admin read" } });
          },
        }),
      }),
      insert: mocks.adminInsert,
    }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.claims.mockResolvedValue({ data: null });
  mocks.getUser.mockResolvedValue({ data: { user: null } });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.profile.mockResolvedValue({ data: null, error: null });
  mocks.createAdmin.mockImplementation(adminClient);
  mocks.parentLink.mockResolvedValue({ data: null, error: null });
  mocks.parentProfile.mockResolvedValue({ data: null, error: null });
  mocks.adminInsert.mockResolvedValue({ error: null });
  mocks.adminGetUserById.mockResolvedValue({ data: { user: null }, error: null });
});

describe("POST /api/feedback", () => {
  it("stores a guest submission with no user id and the parent email", async () => {
    const blank = await post({ pagePath: "/", message: "Nice", email: "" });
    expect(blank.status).toBe(400);
    expect(await blank.json()).toEqual({
      accepted: false,
      error: "Enter a valid email address.",
    });
    expect(mocks.insert).not.toHaveBeenCalled();

    const withEmail = await post({
      pagePath: "/dashboard/academy",
      email: "Guest@Example.com",
    });
    expect(withEmail.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        page_path: "/dashboard/academy",
        user_id: null,
        email: "guest@example.com",
      }),
    );
    expect(mocks.profile).not.toHaveBeenCalled();
    expect(mocks.createAdmin).not.toHaveBeenCalled();
  });

  it("stores a parent submission with their own auth id and account email", async () => {
    mocks.claims.mockResolvedValue({
      data: { claims: { sub: "user-1", email: "stale@example.com" } },
    });
    mocks.getUser.mockResolvedValue({
      data: { user: { email: "Parent@Example.com" } },
    });
    mocks.profile.mockResolvedValue({ data: { account_role: "parent_master" }, error: null });
    const res = await post({ pagePath: "/dashboard/parent?x=1" });
    expect(res.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        page_path: "/dashboard/parent",
        user_id: "user-1",
        email: "parent@example.com",
      }),
    );
    expect(mocks.createAdmin).not.toHaveBeenCalled();
  });

  it("stores the parent account email and ignores a typed address", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
    mocks.getUser.mockResolvedValue({
      data: { user: { email: "account@example.com" } },
    });
    mocks.profile.mockResolvedValue({ data: { account_role: "parent_master" }, error: null });
    const res = await post({
      pagePath: "/dashboard/parent",
      email: "typed@example.com",
      category: "love_it",
      viewport: "1280x800",
    });
    expect(res.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        email: "account@example.com",
        category: "love_it",
        viewport: "1280x800",
      }),
    );
  });

  it("falls back to the parent email claim when the auth user has none", async () => {
    mocks.claims.mockResolvedValue({
      data: { claims: { sub: "user-1", email: "Claim@Example.com" } },
    });
    mocks.profile.mockResolvedValue({ data: { account_role: "teacher" }, error: null });
    const res = await post({ pagePath: "/dashboard/class" });
    expect(res.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "user-1", email: "claim@example.com" }),
    );
  });

  it("attributes a signed-in learner to the linked parent and never stores the learner id", async () => {
    mocks.claims.mockResolvedValue({
      data: { claims: { sub: "kid-1", email: "kid@example.com" } },
    });
    mocks.getUser.mockResolvedValue({
      data: { user: { email: "kid@example.com" } },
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

    const res = await post({
      pagePath: "/dashboard/academy/lesson/101",
      message: "The coins were fun",
      email: "kid@example.com",
    });
    expect(res.status).toBe(200);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.parentLink).toHaveBeenCalledWith("kid-1");
    expect(mocks.adminGetUserById).toHaveBeenCalledWith("parent-9");
    expect(mocks.adminGetUserById).not.toHaveBeenCalledWith("kid-1");
    expect(mocks.adminInsert).toHaveBeenCalledWith({
      page_path: "/dashboard/academy/lesson/101",
      user_id: "parent-9",
      email: "parent@home.com",
      message: "The coins were fun",
      category: null,
      viewport: null,
      user_agent: "TestAgent/1.0",
    });
    const stored = JSON.stringify(mocks.adminInsert.mock.calls);
    expect(stored).not.toContain("kid-1");
    expect(stored).not.toContain("kid@example.com");
  });

  it("stores a learner note with no user id when no parent is linked", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "kid-1" } } });
    mocks.profile.mockResolvedValue({ data: { account_role: "child" }, error: null });
    const res = await post({
      pagePath: "/dashboard/academy",
      email: "kid@example.com",
      message: "hi",
    });
    expect(res.status).toBe(200);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.adminInsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: null, email: null, message: "hi" }),
    );
    expect(JSON.stringify(mocks.adminInsert.mock.calls)).not.toContain("kid-1");
    expect(JSON.stringify(mocks.adminInsert.mock.calls)).not.toContain("kid@example.com");
  });

  it("does not store a learner id when the link points at the learner", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "kid-1" } } });
    mocks.profile.mockResolvedValue({ data: { account_role: "child" }, error: null });
    mocks.parentLink.mockResolvedValue({ data: { parent_id: "kid-1" }, error: null });
    const res = await post({ pagePath: "/dashboard/academy", message: "hi" });
    expect(res.status).toBe(200);
    expect(mocks.adminGetUserById).not.toHaveBeenCalled();
    expect(mocks.adminInsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: null, email: null }),
    );
    expect(JSON.stringify(mocks.adminInsert.mock.calls)).not.toContain("kid-1");
  });

  it("does not attribute a learner to an account that is not a parent", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "kid-1" } } });
    mocks.profile.mockResolvedValue({ data: { account_role: "child" }, error: null });
    mocks.parentLink.mockResolvedValue({ data: { parent_id: "teacher-2" }, error: null });
    mocks.parentProfile.mockResolvedValue({ data: { account_role: "teacher" }, error: null });
    const res = await post({ pagePath: "/", message: "hi" });
    expect(res.status).toBe(200);
    expect(mocks.adminInsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: null, email: null }),
    );
    expect(JSON.stringify(mocks.adminInsert.mock.calls)).not.toContain("kid-1");
    expect(JSON.stringify(mocks.adminInsert.mock.calls)).not.toContain("teacher-2");
  });

  it("does not store a learner id when the admin client is unavailable", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "kid-1" } } });
    mocks.profile.mockResolvedValue({ data: { account_role: "child" }, error: null });
    mocks.createAdmin.mockImplementation(() => {
      throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
    });
    const res = await post({ pagePath: "/", message: "hi" });
    expect(res.status).toBe(500);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.adminInsert).not.toHaveBeenCalled();
    const body = JSON.stringify(await res.json());
    expect(body).not.toContain("kid-1");
    expect(body).not.toContain("SERVICE_ROLE");
  });

  it("refuses a signed-in account with no profile and stores nothing", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "ghost" } } });
    const res = await post({ pagePath: "/" });
    expect(res.status).toBe(403);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.adminInsert).not.toHaveBeenCalled();
  });

  it("rejects invalid bodies", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post({ pagePath: "https://x.example" })).status).toBe(400);
    expect((await post({ pagePath: "/", email: "bad" })).status).toBe(400);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.adminInsert).not.toHaveBeenCalled();
  });

  it("rejects a foreign origin", async () => {
    const res = await post(
      { pagePath: "/", email: "guest@example.com" },
      { origin: "https://evil.example" },
    );
    expect(res.status).toBe(403);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("reports a storage failure without detail", async () => {
    mocks.insert.mockResolvedValue({ error: { message: "secret detail" } });
    const res = await post({ pagePath: "/", email: "guest@example.com" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secret");
  });

  it("reports a learner storage failure without detail and without the learner id", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "kid-1" } } });
    mocks.profile.mockResolvedValue({ data: { account_role: "child" }, error: null });
    mocks.parentLink.mockResolvedValue({ data: { parent_id: "parent-9" }, error: null });
    mocks.parentProfile.mockResolvedValue({
      data: { account_role: "parent_master" },
      error: null,
    });
    mocks.adminInsert.mockResolvedValue({ error: { message: "secret kid-1 detail" } });
    const res = await post({ pagePath: "/dashboard/academy" });
    expect(res.status).toBe(500);
    const body = JSON.stringify(await res.json());
    expect(body).not.toContain("secret");
    expect(body).not.toContain("kid-1");
  });

  it("rate limits one address", async () => {
    let last = 200;
    for (let i = 0; i < 11; i += 1) {
      last = (
        await POST(
          new Request("http://localhost/api/feedback", {
            method: "POST",
            headers: { "x-forwarded-for": "10.9.9.9", host: "localhost" },
            body: JSON.stringify({ pagePath: "/", email: "guest@example.com" }),
          }),
        )
      ).status;
    }
    expect(last).toBe(429);
  });
});
