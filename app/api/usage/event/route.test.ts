import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const accept = vi.hoisted(() => vi.fn(async () => undefined));
const consume = vi.hoisted(() => vi.fn());

vi.mock("@/lib/usage/inbound-usage", () => ({ acceptInboundUsage: accept }));
vi.mock("@/lib/auth/shared-rate-limit", () => ({
  consumeSharedRateLimit: consume,
}));

import { POST } from "@/app/api/usage/event/route";

function beacon(ip = "203.0.113.9"): Request {
  return new Request("http://localhost:3000/api/usage/event", {
    method: "POST",
    headers: { "x-forwarded-for": ip },
    body: JSON.stringify({ eventType: "lesson_start" }),
  });
}

describe("POST /api/usage/event rate limit", () => {
  beforeEach(() => {
    accept.mockClear();
    consume.mockReset();
  });

  it("passes the beacon on when the IP is under its limit", async () => {
    consume.mockResolvedValue({ allowed: true, retryAfterMs: 0, source: "db" });
    const res = await POST(beacon());
    expect(res.status).toBe(204);
    expect(accept).toHaveBeenCalledTimes(1);
    expect(consume).toHaveBeenCalledWith("usage-event:ip:203.0.113.9", 600, 60_000);
  });

  it("drops the beacon with the same empty 204 when the IP is over its limit", async () => {
    consume.mockResolvedValue({ allowed: false, retryAfterMs: 1000, source: "db" });
    const res = await POST(beacon());
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(accept).not.toHaveBeenCalled();
  });
});
