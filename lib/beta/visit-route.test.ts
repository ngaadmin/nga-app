import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createAdmin: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => mocks.createAdmin(),
}));

import { POST } from "@/app/api/beta/visit/route";

const DEVICE_ID = "2c1a0b3d-4e5f-4789-a012-3456789abcde";

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/beta/visit", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "localhost",
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ data: null, error: null });
  mocks.createAdmin.mockReturnValue({ rpc: mocks.rpc });
});

describe("POST /api/beta/visit", () => {
  it("rejects a bad UUID, stage, or path", async () => {
    const badUuid = await post({
      deviceId: "not-a-uuid",
      stage: "landed",
      path: "/",
    });
    expect(badUuid.status).toBe(400);
    expect(await badUuid.json()).toEqual({ ok: false, error: "Invalid device id." });

    const badStage = await post({
      deviceId: DEVICE_ID,
      stage: "signed_up",
      path: "/",
    });
    expect(badStage.status).toBe(400);
    expect(await badStage.json()).toEqual({ ok: false, error: "Invalid stage." });

    const badPath = await post({
      deviceId: DEVICE_ID,
      stage: "landed",
      path: "https://evil.example/beta",
    });
    expect(badPath.status).toBe(400);
    expect(await badPath.json()).toEqual({ ok: false, error: "Invalid path." });

    const protocolRelative = await post({
      deviceId: DEVICE_ID,
      stage: "landed",
      path: "//evil.example/beta",
    });
    expect(protocolRelative.status).toBe(400);

    const queryPath = await post({
      deviceId: DEVICE_ID,
      stage: "landed",
      path: "/beta/start?utm_source=whatsapp",
    });
    expect(queryPath.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "record_beta_anonymous_visit",
      expect.objectContaining({ p_path: "/beta/start" }),
    );

    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("accepts a valid payload and records it with the service-role RPC", async () => {
    const res = await post({
      deviceId: DEVICE_ID,
      stage: "landed",
      path: "/beta/start",
      referrerHost: "wa.me",
      utmSource: "whatsapp",
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mocks.createAdmin).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("record_beta_anonymous_visit", {
      p_device_id: DEVICE_ID,
      p_stage: "landed",
      p_path: "/beta/start",
      p_referrer_host: "wa.me",
      p_utm_source: "whatsapp",
    });
  });

  it("drops an invalid optional referrer or utm instead of rejecting the visit", async () => {
    const res = await post({
      deviceId: DEVICE_ID,
      stage: "entered_app",
      path: "/dashboard/academy",
      referrerHost: "https://wa.me/123",
      utmSource: "whats app",
    });
    expect(res.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "record_beta_anonymous_visit",
      expect.objectContaining({
        p_referrer_host: null,
        p_utm_source: null,
      }),
    );
  });

  it("returns 200 when the database is unreachable", async () => {
    mocks.createAdmin.mockImplementation(() => {
      throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
    });
    const res = await post({
      deviceId: DEVICE_ID,
      stage: "survey_opened",
      path: "/beta/survey",
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});
