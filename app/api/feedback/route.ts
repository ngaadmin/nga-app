import { NextResponse } from "next/server";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import {
  authorizeBrowserMutation,
  clientIpKey,
} from "@/lib/auth/request-guard";
import {
  FEEDBACK_USER_AGENT_MAX,
  feedbackAttributionEmail,
  feedbackAttributionUserId,
  parseFeedbackBody,
  type FeedbackActorRole,
} from "@/lib/feedback/feedback-rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { normalizeEmailAddress } from "@/lib/validation/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_CHARS = 8_000;
const RATE_LIMIT = { limit: 10, windowMs: 10 * 60_000 } as const;

type FeedbackRow = {
  page_path: string;
  user_id: string | null;
  email: string | null;
  message: string | null;
  user_agent: string | null;
};

function refuse(error: string, status: number) {
  return NextResponse.json({ accepted: false, error }, { status });
}

function asRole(value: unknown): FeedbackActorRole | null {
  if (value === "parent_master" || value === "teacher" || value === "child") return value;
  return null;
}

type ClaimRecord = Record<string, unknown> | null;

/**
 * Account email for the signed-in parent or teacher.
 * The auth user is preferred. The verified JWT email claim is the fallback.
 * Never call this for a learner: their address must not be stored.
 */
async function readOwnAccountEmail(
  supabase: Awaited<ReturnType<typeof createClient>>,
  claims: ClaimRecord,
): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getUser();
    const fromUser = normalizeEmailAddress(data.user?.email);
    if (fromUser) return fromUser;
  } catch {
    // Fall through to the signed JWT claim.
  }
  const claimEmail = claims && typeof claims.email === "string" ? claims.email : null;
  return normalizeEmailAddress(claimEmail) ?? null;
}

/**
 * Linked parent_master for a learner, read with the service role.
 * The learner's own id is never returned. A class seat with no household
 * link returns null (the note is still stored, with no user id).
 */
async function linkedParentId(
  admin: ReturnType<typeof createAdminClient>,
  learnerId: string,
): Promise<string | null> {
  const { data: link, error: linkError } = await admin
    .from("parent_child")
    .select("parent_id")
    .eq("child_id", learnerId)
    .maybeSingle();
  if (linkError) throw new Error("parent link lookup failed");

  const parentId =
    link && typeof link.parent_id === "string" ? link.parent_id : null;
  if (!parentId || parentId === learnerId) return null;

  const { data: parent, error: parentError } = await admin
    .from("profiles")
    .select("account_role")
    .eq("id", parentId)
    .maybeSingle();
  if (parentError) throw new Error("parent profile lookup failed");
  if (parent?.account_role !== "parent_master") return null;
  return parentId;
}

async function parentAccountEmail(
  admin: ReturnType<typeof createAdminClient>,
  parentId: string,
): Promise<string | null> {
  const { data, error } = await admin.auth.admin.getUserById(parentId);
  if (error) return null;
  return normalizeEmailAddress(data.user?.email) ?? null;
}

/**
 * Beta feedback.
 * - No session: user id null, optional email from the form.
 * - Signed-in parent or teacher: their auth id, and their account email
 *   unless they submitted one.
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
    const supabase = await createClient();
    const { data: claimsData } = await supabase.auth.getClaims();
    const claims = (claimsData?.claims ?? null) as ClaimRecord;
    const actorId = typeof claims?.sub === "string" && claims.sub ? claims.sub : null;

    let role: FeedbackActorRole | null = null;
    if (actorId) {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("account_role")
        .eq("id", actorId)
        .maybeSingle();
      if (profileError) return refuse("Could not send. Try again.", 500);
      role = asRole(profile?.account_role);
      if (!role) return refuse("Feedback is not available for this account.", 403);
    }

    const base = {
      page_path: parsed.value.pagePath,
      message: parsed.value.message,
      user_agent: userAgent,
    };

    if (role === "child" && actorId) {
      const admin = createAdminClient();
      const parentId = await linkedParentId(admin, actorId);
      const storedUserId = feedbackAttributionUserId({
        actorId,
        role: "child",
        parentId,
      });
      const accountEmail =
        storedUserId && storedUserId !== actorId
          ? await parentAccountEmail(admin, storedUserId)
          : null;
      const row: FeedbackRow = {
        ...base,
        user_id: storedUserId === actorId ? null : storedUserId,
        email: feedbackAttributionEmail({
          role: "child",
          submittedEmail: parsed.value.email,
          accountEmail,
          storedUserId: storedUserId === actorId ? null : storedUserId,
        }),
      };
      if (row.user_id === actorId) return refuse("Could not send. Try again.", 500);
      const { error } = await admin.from("beta_feedback").insert(row);
      if (error) return refuse("Could not send. Try again.", 500);
      return NextResponse.json({ accepted: true });
    }

    const storedUserId = feedbackAttributionUserId({
      actorId,
      role,
      parentId: null,
    });
    const accountEmail =
      role === "parent_master" || role === "teacher"
        ? await readOwnAccountEmail(supabase, claims)
        : null;
    const row: FeedbackRow = {
      ...base,
      user_id: storedUserId,
      email: feedbackAttributionEmail({
        role,
        submittedEmail: parsed.value.email,
        accountEmail,
        storedUserId,
      }),
    };
    // No .select(): clients have no SELECT policy on this table.
    const { error } = await supabase.from("beta_feedback").insert(row);
    if (error) return refuse("Could not send. Try again.", 500);
  } catch {
    return refuse("Could not send. Try again.", 500);
  }

  return NextResponse.json({ accepted: true });
}
