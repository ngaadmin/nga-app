import { NextResponse } from "next/server";
import { getSupabaseUrl } from "@/lib/supabase/keys";
import {
  decideTestHealth,
  TEST_SUPABASE_PROJECT_REF,
  type TestHealthOk,
} from "@/lib/deploy/test-health";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Test-runner probe. 200 only when this server is a Vercel preview pointed
 * at the nga-test database. Every other case, including production, is a 404
 * with no project details. Does not read keys or query the database.
 */
export function GET() {
  try {
    const decision = decideTestHealth({
      supabaseUrl: getSupabaseUrl(),
      vercelEnv: process.env.VERCEL_ENV,
      publicVercelEnv: process.env.NEXT_PUBLIC_VERCEL_ENV,
      commitSha: process.env.VERCEL_GIT_COMMIT_SHA,
    });
    if (!isConfirmedTest(decision)) {
      return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json(
      {
        isTest: decision.isTest,
        environment: decision.environment,
        supabaseRef: decision.supabaseRef,
        vercelEnv: decision.vercelEnv,
        commitSha: decision.commitSha,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  }
}

function isConfirmedTest(decision: ReturnType<typeof decideTestHealth>): decision is TestHealthOk {
  return (
    decision.ok === true &&
    decision.isTest === true &&
    decision.environment === "test" &&
    decision.supabaseRef === TEST_SUPABASE_PROJECT_REF &&
    decision.vercelEnv === "preview"
  );
}
