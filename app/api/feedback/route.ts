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
import { resolveStoredContact } from "@/lib/feedback/resolve-attribution";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_CHARS = 8_000;
const RATE_LIMIT = { limit: 10, windowMs: 10 * 60_000 } as const;

type FeedbackRow = {
  page_path: string;
  user_id: string | null;
  email: string | null;
  message: string | null;
  category: string | null;
  viewport: string | null;
  user_agent: string | null;
};

function refuse(error: string, status: number) {
  return NextResponse.json({ accepted: false, error }, { status });
}

/**
 * Feedback notes.
 * - No session: user id null. Email is required (saved invite address or typed parent email).
 * - Signed-in parent or teacher: their auth id and account email.
 * - Signed-in learner: the linked parent's id and account email.
 *   The learner id is never stored. Written with the service role because
 *   client RLS has no learner insert policy.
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

  const userAgent =
    request.headers.get("user-agent")?.slice(0, FEEDBACK_USER_AGENT_MAX) || null;

  try {
    const contact = await resolveStoredContact(parsed.value.email);
    if (!contact.ok) return refuse(contact.error, contact.status);

    const row: FeedbackRow = {
      page_path: parsed.value.pagePath,
      message: parsed.value.message,
      category: parsed.value.category,
      viewport: parsed.value.viewport,
      user_agent: userAgent,
      user_id: contact.userId,
      email: contact.email,
    };
    const writer = contact.viaAdmin ? createAdminClient() : await createClient();
    // No .select(): clients have no SELECT policy on this table.
    const { error } = await writer.from("beta_feedback").insert(row);
    if (error) return refuse("Could not send. Try again.", 500);
  } catch {
    return refuse("Could not send. Try again.", 500);
  }

  return NextResponse.json({ accepted: true });
}
