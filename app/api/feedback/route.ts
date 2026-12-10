import { NextResponse } from "next/server";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import {
  authorizeBrowserMutation,
  clientIpKey,
} from "@/lib/auth/request-guard";
import {
  FEEDBACK_USER_AGENT_MAX,
  parseFeedbackBody,
} from "@/lib/feedback/feedback-rules";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_CHARS = 8_000;
const RATE_LIMIT = { limit: 10, windowMs: 10 * 60_000 } as const;

function refuse(error: string, status: number) {
  return NextResponse.json({ accepted: false, error }, { status });
}

/**
 * Beta feedback. Insert-only through the caller's own Supabase role, so the
 * table's RLS policies are the final gate.
 * - No session: stored as a guest (no user id).
 * - Signed-in parent or teacher: stored with their auth user id.
 * - Signed-in learner: refused, nothing stored. Learners never see the button.
 */
export async function POST(request: Request) {
  const auth = authorizeBrowserMutation(request);
  if (!auth.ok) return refuse(auth.error, auth.status);

  const limit = consumeRateLimit(
    `feedback:ip:${clientIpKey(request)}`,
    RATE_LIMIT.limit,
    RATE_LIMIT.windowMs,
  );
  if (!limit.allowed) return refuse("Too many requests. Try again shortly.", 429);

  let parsed;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return refuse("That is too long.", 413);
    parsed = parseFeedbackBody(JSON.parse(text) as unknown);
  } catch {
    return refuse("Invalid request.", 400);
  }
  if (!parsed.ok) return refuse(parsed.error, 400);

  try {
    const supabase = await createClient();
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId =
      typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

    if (userId) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("account_role")
        .eq("id", userId)
        .maybeSingle();
      const role = (profile as { account_role?: string } | null)?.account_role;
      if (role !== "parent_master" && role !== "teacher") {
        // A learner, or an account with no profile yet. Store nothing.
        return refuse("Feedback is not available for this account.", 403);
      }
    }

    const userAgent =
      request.headers.get("user-agent")?.slice(0, FEEDBACK_USER_AGENT_MAX) || null;

    // No .select(): clients have no SELECT policy on this table.
    const { error } = await supabase.from("beta_feedback").insert({
      page_path: parsed.value.pagePath,
      user_id: userId,
      email: parsed.value.email,
      message: parsed.value.message,
      user_agent: userAgent,
    });
    if (error) return refuse("Could not send. Try again.", 500);
  } catch {
    return refuse("Could not send. Try again.", 500);
  }

  return NextResponse.json({ accepted: true });
}
