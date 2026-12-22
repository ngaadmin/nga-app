/**
 * Decides whether this process is the test deployment.
 *
 * Success is an allow-list: the Supabase URL host must be the nga-test
 * project, and the server must be a Vercel preview. Any other project ref
 * (including production and unknown hosts), a production Vercel environment,
 * or unreadable config is refused. The production ref is not listed here.
 */

export const TEST_SUPABASE_PROJECT_REF = "gullnudronyguhkwppta";

const TEST_VERCEL_ENV = "preview";
const PRODUCTION_VERCEL_ENV = "production";
const COMMIT_SHA = /^[0-9a-f]{40}$/;

export type TestHealthInput = {
  supabaseUrl?: string;
  vercelEnv?: string;
  publicVercelEnv?: string;
  commitSha?: string;
};

export type TestHealthOk = {
  ok: true;
  isTest: true;
  environment: "test";
  supabaseRef: typeof TEST_SUPABASE_PROJECT_REF;
  vercelEnv: typeof TEST_VERCEL_ENV;
  commitSha: string | null;
};

export type TestHealthBlocked = {
  ok: false;
};

export type TestHealthDecision = TestHealthOk | TestHealthBlocked;

export function decideTestHealth(input: TestHealthInput): TestHealthDecision {
  try {
    const vercelEnv = trimmed(input.vercelEnv);
    const publicVercelEnv = trimmed(input.publicVercelEnv);
    if (
      vercelEnv === PRODUCTION_VERCEL_ENV ||
      publicVercelEnv === PRODUCTION_VERCEL_ENV
    ) {
      return { ok: false };
    }
    if (vercelEnv !== TEST_VERCEL_ENV) return { ok: false };
    if (projectRefFromSupabaseUrl(input.supabaseUrl) !== TEST_SUPABASE_PROJECT_REF) {
      return { ok: false };
    }
    return {
      ok: true,
      isTest: true,
      environment: "test",
      supabaseRef: TEST_SUPABASE_PROJECT_REF,
      vercelEnv: TEST_VERCEL_ENV,
      commitSha: normalizeCommitSha(input.commitSha),
    };
  } catch {
    return { ok: false };
  }
}

function trimmed(value: string | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Project ref from a Supabase URL host (`https://<ref>.supabase.co`).
 * Returns null for anything else, including credentials or a non-https URL.
 */
function projectRefFromSupabaseUrl(url: string | undefined): string | null {
  if (typeof url !== "string") return null;
  const trimmedUrl = url.trim();
  if (trimmedUrl === "") return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmedUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username !== "" || parsed.password !== "") return null;
  if (parsed.port !== "" && parsed.port !== "443") return null;
  const suffix = ".supabase.co";
  const host = parsed.hostname.toLowerCase();
  if (!host.endsWith(suffix)) return null;
  const ref = host.slice(0, -suffix.length);
  if (!/^[a-z0-9]{20}$/.test(ref)) return null;
  return ref;
}

/** Full git SHA only. Anything else stays out of the response. */
function normalizeCommitSha(value: string | undefined): string | null {
  if (typeof value !== "string") return null;
  const sha = value.trim().toLowerCase();
  if (!COMMIT_SHA.test(sha)) return null;
  return sha;
}
