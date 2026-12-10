import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  role: vi.fn(),
  insert: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: mocks.claims },
    from: mocks.from,
  }),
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

beforeEach(() => {
  vi.clearAllMocks();
  mocks.claims.mockResolvedValue({ data: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.role.mockResolvedValue({ data: null });
  mocks.from.mockImplementation((table: string) =>
    table === "profiles"
      ? {
          select: () => ({
            eq: () => ({ maybeSingle: mocks.role }),
          }),
        }
      : { insert: mocks.insert },
  );
});

describe("POST /api/feedback", () => {
  it("stores a guest submission with no user id", async () => {
    const res = await post({ pagePath: "/", message: "Nice", email: "" });
    expect(res.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith({
      page_path: "/",
      user_id: null,
      email: null,
      message: "Nice",
      user_agent: "TestAgent/1.0",
    });
    expect(mocks.role).not.toHaveBeenCalled();
  });

  it("stores a parent submission with their own auth id", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
    mocks.role.mockResolvedValue({ data: { account_role: "parent_master" } });
    const res = await post({ pagePath: "/dashboard/parent?x=1", email: "p@example.com" });
    expect(res.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        page_path: "/dashboard/parent",
        user_id: "user-1",
        email: "p@example.com",
      }),
    );
  });

  it("refuses a signed-in learner and stores nothing", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "kid-1" } } });
    mocks.role.mockResolvedValue({ data: { account_role: "child" } });
    const res = await post({ pagePath: "/dashboard/academy", message: "hi" });
    expect(res.status).toBe(403);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("refuses a signed-in account with no profile", async () => {
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "ghost" } } });
    const res = await post({ pagePath: "/" });
    expect(res.status).toBe(403);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("rejects invalid bodies", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post({ pagePath: "https://x.example" })).status).toBe(400);
    expect((await post({ pagePath: "/", email: "bad" })).status).toBe(400);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("rejects a foreign origin", async () => {
    const res = await post({ pagePath: "/" }, { origin: "https://evil.example" });
    expect(res.status).toBe(403);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("reports a storage failure without detail", async () => {
    mocks.insert.mockResolvedValue({ error: { message: "secret detail" } });
    const res = await post({ pagePath: "/" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secret");
  });

  it("rate limits one address", async () => {
    let last = 200;
    for (let i = 0; i < 11; i += 1) {
      last = (
        await POST(
          new Request("http://localhost/api/feedback", {
            method: "POST",
            headers: { "x-forwarded-for": "10.9.9.9", host: "localhost" },
            body: JSON.stringify({ pagePath: "/" }),
          }),
        )
      ).status;
    }
    expect(last).toBe(429);
  });
});
