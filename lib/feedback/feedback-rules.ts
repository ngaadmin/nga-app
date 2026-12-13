import type { UserSession } from "@/lib/onboarding/guest-session";
import { EMAIL_PATTERN, normalizeEmailAddress } from "@/lib/validation/email";

export type FeedbackSessionInput = Pick<UserSession, "accessMode">;

export const FEEDBACK_API_PATH = "/api/feedback" as const;
export const FEEDBACK_MESSAGE_MAX = 2000;
export const FEEDBACK_EMAIL_MAX = 254;
export const FEEDBACK_PATH_MAX = 200;
export const FEEDBACK_USER_AGENT_MAX = 300;
export const FEEDBACK_VIEWPORT_MAX = 32;

export const FEEDBACK_CATEGORIES = ["love_it", "idea", "issue"] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export type FeedbackActorRole = "parent_master" | "teacher" | "child";

export type FeedbackVisibility = {
  show: boolean;
};

const FEEDBACK_HIDDEN_PATHS = new Set(["/beta/start", "/beta/survey"]);

/**
 * Route only: drop a hash, a query (`?step=2`), and trailing slashes.
 * A full URL is reduced to its pathname.
 */
export function feedbackPathname(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  let path = trimmed.split("#", 1)[0]?.split("?", 1)[0] ?? "";
  if (!path.startsWith("/")) {
    try {
      path = new URL(trimmed).pathname;
    } catch {
      path = path.startsWith("/") ? path : `/${path}`;
    }
  }
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path;
}

export function isFeedbackHiddenPath(pathname: string): boolean {
  return FEEDBACK_HIDDEN_PATHS.has(feedbackPathname(pathname));
}

/**
 * Who sees the Feedback button.
 * Parents, teachers, learners, guests, and visitors see it on every screen,
 * including lessons. It stays off the start and wrap-up survey pages.
 * `session` is accepted so callers can pass the live session without
 * the button depending on role.
 */
export function resolveFeedbackVisibility(
  _session: FeedbackSessionInput | null,
  pathname: string,
): FeedbackVisibility {
  if (isFeedbackHiddenPath(pathname) || !feedbackPathname(pathname)) return { show: false };
  return { show: true };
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
 * Parents and teachers are tagged with their account email.
 * Guests use the invite or survey address they already have. They are not asked
 * for it on the feedback panel.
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
    return account;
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
  category: FeedbackCategory | null;
  viewport: string | null;
};

const VIEWPORT_PATTERN = /^\d{2,5}x\d{2,5}$/;

function parseCategory(value: unknown): FeedbackCategory | null | "invalid" {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return "invalid";
  return (FEEDBACK_CATEGORIES as readonly string[]).includes(value)
    ? (value as FeedbackCategory)
    : "invalid";
}

function parseViewport(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > FEEDBACK_VIEWPORT_MAX) return null;
  return VIEWPORT_PATTERN.test(trimmed) ? trimmed : null;
}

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

  const category = parseCategory(record.category);
  if (category === "invalid") return { ok: false, error: "Invalid request." };

  return {
    ok: true,
    value: {
      pagePath,
      email: rawEmail || null,
      message: rawMessage || null,
      category,
      viewport: parseViewport(record.viewport),
    },
  };
}
