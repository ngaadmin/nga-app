import type { UserSession } from "@/lib/onboarding/guest-session";
import { resolveHouseholdEmail } from "@/lib/onboarding/registered-accounts";
import { EMAIL_PATTERN } from "@/lib/validation/email";

export type FeedbackSessionInput = Pick<
  UserSession,
  | "accessMode"
  | "accountRole"
  | "isTeacher"
  | "learnerEmail"
  | "email"
  | "parentEmail"
>;

export const FEEDBACK_API_PATH = "/api/feedback" as const;
export const FEEDBACK_MESSAGE_MAX = 2000;
export const FEEDBACK_EMAIL_MAX = 254;
export const FEEDBACK_PATH_MAX = 200;
export const FEEDBACK_USER_AGENT_MAX = 300;

/** Lessons stay free of floating chrome. */
const HIDDEN_PREFIXES = ["/dashboard/academy/lesson"] as const;

/** Pages before the app proper: front door, sign-in, sign-up, school, privacy. */
function isPreAppPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/school") ||
    pathname.startsWith("/privacy")
  );
}

export type FeedbackVisibility = {
  show: boolean;
  /** Pre-filled email. Only ever a parent or teacher account email. */
  email: string;
};

/**
 * Who sees the Feedback button.
 * - Signed-in parent or teacher: every page except lessons.
 * - Signed-in learner (any child role): never.
 * - Guest session (a guest may be a child playing): front door and sign-up
 *   pages only, never inside the dashboard.
 * - No session: front door and sign-up pages, email left blank.
 */
export function resolveFeedbackVisibility(
  session: FeedbackSessionInput | null,
  pathname: string,
): FeedbackVisibility {
  const hidden = { show: false, email: "" };
  if (!pathname || HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return hidden;
  }

  if (!session) {
    return isPreAppPath(pathname) ? { show: true, email: "" } : hidden;
  }

  const isAdult =
    session.accessMode === "registered" &&
    (session.accountRole === "parent_master" ||
      session.accountRole === "teacher" ||
      session.isTeacher === true);
  if (isAdult) {
    return { show: true, email: resolveHouseholdEmail(session as UserSession) ?? "" };
  }

  if (session.accessMode === "guest") {
    return isPreAppPath(pathname) ? { show: true, email: "" } : hidden;
  }

  // A registered learner.
  return hidden;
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
