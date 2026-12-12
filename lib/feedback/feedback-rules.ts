import type { UserSession } from "@/lib/onboarding/guest-session";
import { EMAIL_PATTERN, normalizeEmailAddress } from "@/lib/validation/email";

export type FeedbackSessionInput = Pick<UserSession, "accessMode">;

export const FEEDBACK_API_PATH = "/api/feedback" as const;
export const FEEDBACK_MESSAGE_MAX = 2000;
export const FEEDBACK_EMAIL_MAX = 254;
export const FEEDBACK_PATH_MAX = 200;
export const FEEDBACK_USER_AGENT_MAX = 300;

export type FeedbackActorRole = "parent_master" | "teacher" | "child";

export type FeedbackVisibility = {
  show: boolean;
  /**
   * Guests and visitors may type an optional email.
   * Signed-in accounts never see the field. The server stores the parent
   * or teacher account email itself.
   */
  collectEmail: boolean;
};

/**
 * Who sees the Feedback button during the beta.
 * Signed-in parents, teachers, and learners, guests, and visitors all see
 * it on every screen, including lessons and the dashboard.
 */
export function resolveFeedbackVisibility(
  session: FeedbackSessionInput | null,
  pathname: string,
): FeedbackVisibility {
  if (!pathname) return { show: false, collectEmail: false };
  const signedIn = session?.accessMode === "registered";
  return { show: true, collectEmail: !signedIn };
}

/**
 * The user id written to beta_feedback.
 * A learner is attributed to their linked parent. Their own id is never returned.
 * Guests, and learners with no parent, store null.
 */
export function feedbackAttributionUserId(input: {
  actorId: string | null;
  role: FeedbackActorRole | null;
  parentId: string | null;
}): string | null {
  if (!input.actorId || !input.role) return null;
  if (input.role === "parent_master" || input.role === "teacher") return input.actorId;
  if (!input.parentId || input.parentId === input.actorId) return null;
  return input.parentId;
}

/**
 * The email written to beta_feedback.
 * Learners never contribute an address: only the linked parent's account email,
 * and only when that parent id is the value being stored.
 * Parents and teachers use an address they typed, otherwise their account email.
 * Guests use the optional address they typed.
 */
export function feedbackAttributionEmail(input: {
  role: FeedbackActorRole | null;
  submittedEmail: string | null;
  accountEmail: string | null;
  storedUserId: string | null;
}): string | null {
  const submitted = normalizeEmailAddress(input.submittedEmail) ?? null;
  const account = normalizeEmailAddress(input.accountEmail) ?? null;
  if (input.role === "child") {
    return input.storedUserId ? account : null;
  }
  if (input.role === "parent_master" || input.role === "teacher") {
    return submitted ?? account;
  }
  return submitted;
}

/** Route only: no query string, no hash, no host. Null when unusable. */
export function normalizeFeedbackPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  const route = trimmed.split(/[?#]/, 1)[0];
  if (!route || route.length > FEEDBACK_PATH_MAX) return null;
  return route;
}

export type ParsedFeedback = {
  pagePath: string;
  email: string | null;
  message: string | null;
};

export type FeedbackParseResult =
  | { ok: true; value: ParsedFeedback }
  | { ok: false; error: string };

export function parseFeedbackBody(body: unknown): FeedbackParseResult {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid request." };
  }
  const record = body as Record<string, unknown>;

  const pagePath = normalizeFeedbackPath(record.pagePath);
  if (!pagePath) return { ok: false, error: "Invalid page." };

  const rawMessage = typeof record.message === "string" ? record.message.trim() : "";
  if (rawMessage.length > FEEDBACK_MESSAGE_MAX) {
    return { ok: false, error: "That is too long." };
  }

  const rawEmail =
    typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  if (rawEmail && (rawEmail.length > FEEDBACK_EMAIL_MAX || !EMAIL_PATTERN.test(rawEmail))) {
    return { ok: false, error: "Enter a valid email address." };
  }

  return {
    ok: true,
    value: {
      pagePath,
      email: rawEmail || null,
      message: rawMessage || null,
    },
  };
}
