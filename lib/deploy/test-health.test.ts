import { afterEach, describe, expect, it } from "vitest";

import { GET } from "@/app/api/test-health/route";
import { decideTestHealth, TEST_SUPABASE_PROJECT_REF } from "@/lib/deploy/test-health";

const TEST_URL = `https://${TEST_SUPABASE_PROJECT_REF}.supabase.co`;
const PRODUCTION_REF = "ugsvzfbviukmpclvsdct";
const PRODUCTION_URL = `https://${PRODUCTION_REF}.supabase.co`;
const COMMIT_SHA = "1b994bc88f4a84b8976f4e8ada64dd5096b5743c";

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "VERCEL_ENV",
  "NEXT_PUBLIC_VERCEL_ENV",
  "VERCEL_GIT_COMMIT_SHA",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEY",
] as const;

const envSnapshot = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]])) as Record<
  (typeof ENV_KEYS)[number],
  string | undefined
>;

function setEnv(key: (typeof ENV_KEYS)[number], value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

function useEnv(values: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>) {
  for (const key of ENV_KEYS) setEnv(key, undefined);
  for (const [key, value] of Object.entries(values) as [
    (typeof ENV_KEYS)[number],
    string | undefined,
  ][]) {
    setEnv(key, value);
  }
}

afterEach(() => {
  for (const key of ENV_KEYS) setEnv(key, envSnapshot[key]);
});

const testPreview = {
  supabaseUrl: TEST_URL,
  vercelEnv: "preview",
  commitSha: COMMIT_SHA,
} as const;

describe("decideTestHealth", () => {
  it("confirms the test project on a Vercel preview", () => {
    expect(decideTestHealth(testPreview)).toEqual({
      ok: true,
      isTest: true,
      environment: "test",
      supabaseRef: TEST_SUPABASE_PROJECT_REF,
      vercelEnv: "preview",
      commitSha: COMMIT_SHA,
    });
  });

  it("blocks a production Vercel environment even when the URL is the test project", () => {
    expect(
      decideTestHealth({
        supabaseUrl: TEST_URL,
        vercelEnv: "production",
        commitSha: COMMIT_SHA,
      }),
    ).toEqual({ ok: false });
    expect(
      decideTestHealth({
        supabaseUrl: TEST_URL,
        vercelEnv: "preview",
        publicVercelEnv: "production",
        commitSha: COMMIT_SHA,
      }),
    ).toEqual({ ok: false });
  });

  it("blocks the production project ref on a preview", () => {
    expect(
      decideTestHealth({
        supabaseUrl: PRODUCTION_URL,
        vercelEnv: "preview",
        commitSha: COMMIT_SHA,
      }),
    ).toEqual({ ok: false });
  });

  it("blocks missing, unknown, and non-preview config", () => {
    expect(decideTestHealth({ vercelEnv: "preview", commitSha: COMMIT_SHA })).toEqual({ ok: false });
    expect(
      decideTestHealth({
        supabaseUrl: "   ",
        vercelEnv: "preview",
        commitSha: COMMIT_SHA,
      }),
    ).toEqual({ ok: false });
    expect(
      decideTestHealth({
        supabaseUrl: "https://abcdefghijklmnopqrst.supabase.co",
        vercelEnv: "preview",
        commitSha: COMMIT_SHA,
      }),
    ).toEqual({ ok: false });
    expect(
      decideTestHealth({
        supabaseUrl: "https://example.com",
        vercelEnv: "preview",
        commitSha: COMMIT_SHA,
      }),
    ).toEqual({ ok: false });
    expect(
      decideTestHealth({
        supabaseUrl: TEST_URL,
        vercelEnv: "development",
        commitSha: COMMIT_SHA,
      }),
    ).toEqual({ ok: false });
    expect(decideTestHealth({ supabaseUrl: TEST_URL, commitSha: COMMIT_SHA })).toEqual({ ok: false });
    expect(
      decideTestHealth({
        supabaseUrl: `http://${TEST_SUPABASE_PROJECT_REF}.supabase.co`,
        vercelEnv: "preview",
        commitSha: COMMIT_SHA,
      }),
    ).toEqual({ ok: false });
    expect(
      decideTestHealth({
        supabaseUrl: `https://user:secret@${TEST_SUPABASE_PROJECT_REF}.supabase.co`,
        vercelEnv: "preview",
        commitSha: COMMIT_SHA,
      }),
    ).toEqual({ ok: false });
    expect(
      decideTestHealth({
        supabaseUrl: "not a url",
        vercelEnv: "preview",
        commitSha: COMMIT_SHA,
      }),
    ).toEqual({ ok: false });
  });

  it("keeps a commit value that is not a git SHA out of the result", () => {
    expect(
      decideTestHealth({
        ...testPreview,
        commitSha: "service-role-secret-value",
      }),
    ).toEqual({
      ok: true,
      isTest: true,
      environment: "test",
      supabaseRef: TEST_SUPABASE_PROJECT_REF,
      vercelEnv: "preview",
      commitSha: null,
    });
  });
});

describe("GET /api/test-health", () => {
  it("returns isTest true for the test project on preview", async () => {
    useEnv({
      NEXT_PUBLIC_SUPABASE_URL: `${TEST_URL}?apikey=anon-secret-value`,
      VERCEL_ENV: "preview",
      VERCEL_GIT_COMMIT_SHA: COMMIT_SHA,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-secret-value",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-secret-value",
    });

    const response = await GET();
    const body: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toEqual({
      isTest: true,
      environment: "test",
      supabaseRef: TEST_SUPABASE_PROJECT_REF,
      vercelEnv: "preview",
      commitSha: COMMIT_SHA,
    });
    const text = JSON.stringify(body);
    expect(text).not.toContain("anon-secret-value");
    expect(text).not.toContain("service-role-secret-value");
    expect(text).not.toContain("apikey");
    expect(text).not.toContain("supabase.co");
  });

  it("blocks a production Vercel environment", async () => {
    useEnv({
      NEXT_PUBLIC_SUPABASE_URL: TEST_URL,
      VERCEL_ENV: "production",
      VERCEL_GIT_COMMIT_SHA: COMMIT_SHA,
      SUPABASE_SERVICE_ROLE_KEY: "service-role-secret-value",
    });

    const response = await GET();

    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "Not found" });
  });

  it("blocks the production project ref on a preview", async () => {
    useEnv({
      NEXT_PUBLIC_SUPABASE_URL: PRODUCTION_URL,
      VERCEL_ENV: "preview",
      VERCEL_GIT_COMMIT_SHA: COMMIT_SHA,
    });

    const response = await GET();
    const body: unknown = await response.json();

    expect(response.status).toBe(404);
    expect(body).toEqual({ error: "Not found" });
    expect(JSON.stringify(body)).not.toContain(PRODUCTION_REF);
  });

  it("blocks missing or unknown config", async () => {
    useEnv({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_SHA: COMMIT_SHA });
    const missing = await GET();
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ error: "Not found" });

    useEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
      VERCEL_ENV: "preview",
      VERCEL_GIT_COMMIT_SHA: COMMIT_SHA,
    });
    const unknown = await GET();
    const body: unknown = await unknown.json();
    expect(unknown.status).toBe(404);
    expect(body).toEqual({ error: "Not found" });
    expect(JSON.stringify(body)).not.toContain("isTest");
  });
});
