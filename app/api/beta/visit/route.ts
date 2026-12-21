import { NextResponse } from "next/server";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import {
  authorizeBrowserMutation,
  clientIpKey,
} from "@/lib/auth/request-guard";
import { parseBetaAnonymousVisitBody } from "@/lib/beta/anonymous-visit";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_CHARS = 1_000;
const RATE_LIMIT = { limit: 30, windowMs: 10 * 60_000 } as const;

function ok() {
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

function refuse(error: string, status: number) {
  return NextResponse.json(
    { ok: false, error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function requestHost(request: Request): string | null {
  const host = request.headers.get("host")?.trim().toLowerCase();
  return host || null;
}

/**
 * Anonymous beta funnel beacon.
 * Stores a random device id, paths, optional referrer host, and optional
 * utm_source. Never logs or stores IP, email, or other PII.
 * A storage failure still returns 200 so the client is never blocked.
 */
export async function POST(request: Request) {
  const auth = authorizeBrowserMutation(request);
  if (!auth.ok) return refuse(auth.error, auth.status);

  const limit = consumeRateLimit(
    `beta-visit:ip:${clientIpKey(request)}`,
    RATE_LIMIT.limit,
    RATE_LIMIT.windowMs,
  );
  if (!limit.allowed) return ok();

  let parsed;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return refuse("Invalid request.", 413);
    parsed = parseBetaAnonymousVisitBody(JSON.parse(text) as unknown, requestHost(request));
  } catch {
    return refuse("Invalid request.", 400);
  }
  if (!parsed.ok) return refuse(parsed.error, 400);

  try {
    const admin = createAdminClient();
    await admin.rpc("record_beta_anonymous_visit", {
      p_device_id: parsed.value.deviceId,
      p_stage: parsed.value.stage,
      p_path: parsed.value.path,
      p_referrer_host: parsed.value.referrerHost,
      p_utm_source: parsed.value.utmSource,
    });
  } catch {
    // Missing keys, a missing table, or a network error must not break the app.
  }

  return ok();
}
