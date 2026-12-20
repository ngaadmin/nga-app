import { NextResponse } from "next/server";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import {
  authorizeBrowserMutation,
  clientIpKey,
} from "@/lib/auth/request-guard";
import { FEEDBACK_USER_AGENT_MAX } from "@/lib/feedback/feedback-rules";
import { resolveStoredContact } from "@/lib/feedback/resolve-attribution";
import { parseSurveyBody } from "@/lib/feedback/survey-rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_CHARS = 16_000;
const RATE_LIMIT = { limit: 6, windowMs: 10 * 60_000 } as const;

function refuse(error: string, status: number) {
  return NextResponse.json({ accepted: false, error }, { status });
}

/**
 * Wrap-up survey. Same attribution rules as feedback notes:
 * a parent or teacher id, or null. Never a learner id.
 * Unsigned guests must include a parent email.
 */
export async function POST(request: Request) {
  const auth = authorizeBrowserMutation(request);
  if (!auth.ok) return refuse(auth.error, auth.status);

  const limit = consumeRateLimit(
    `beta-survey:ip:${clientIpKey(request)}`,
    RATE_LIMIT.limit,
    RATE_LIMIT.windowMs,
  );
  if (!limit.allowed) return refuse("Too many requests. Try again shortly.", 429);

  let parsed;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return refuse("That is too long.", 413);
    parsed = parseSurveyBody(JSON.parse(text) as unknown);
  } catch {
    return refuse("Invalid request.", 400);
  }
  if (!parsed.ok) return refuse(parsed.error, 400);

  const userAgent =
    request.headers.get("user-agent")?.slice(0, FEEDBACK_USER_AGENT_MAX) || null;
  const answers = parsed.value;

  try {
    const contact = await resolveStoredContact(answers.email);
    if (!contact.ok) return refuse(contact.error, contact.status);

    const row = {
      user_id: contact.userId,
      email: contact.email,
      return_likelihood: answers.returnLikelihood,
      return_follow_up: answers.returnFollowUp,
      area_academy: answers.academy,
      area_academy_follow_up: answers.academyFollowUp,
      area_launchpad: answers.launchpad,
      area_launchpad_follow_up: answers.launchpadFollowUp,
      area_vault: answers.vault,
      area_vault_follow_up: answers.vaultFollowUp,
      child_reaction: answers.childReaction,
      other_share: answers.otherShare,
      quote_consent: answers.quoteConsent,
      user_agent: userAgent,
      viewport: answers.viewport,
    };

    const writer = contact.viaAdmin ? createAdminClient() : await createClient();
    const { error } = await writer.from("beta_survey_responses").insert(row);
    if (error) return refuse("Could not send. Try again.", 500);
  } catch {
    return refuse("Could not send. Try again.", 500);
  }

  return NextResponse.json({ accepted: true });
}
