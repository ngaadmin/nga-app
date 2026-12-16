import { EMAIL_PATTERN, normalizeEmailAddress } from "@/lib/validation/email";
import { FEEDBACK_MESSAGE_MAX, FEEDBACK_VIEWPORT_MAX } from "@/lib/feedback/feedback-rules";

export const SURVEY_RETURN_OPTIONS = [
  "very_likely",
  "somewhat_likely",
  "not_sure",
  "somewhat_unlikely",
  "very_unlikely",
] as const;

export const SURVEY_AREA_OPTIONS = ["great", "okay", "needs_work", "didnt_try"] as const;

export type SurveyReturn = (typeof SURVEY_RETURN_OPTIONS)[number];
export type SurveyArea = (typeof SURVEY_AREA_OPTIONS)[number];

const UNLIKELY = new Set<SurveyReturn>(["somewhat_unlikely", "very_unlikely"]);

export type ParsedSurvey = {
  returnLikelihood: SurveyReturn;
  returnFollowUp: string | null;
  academy: SurveyArea;
  academyFollowUp: string | null;
  launchpad: SurveyArea;
  launchpadFollowUp: string | null;
  vault: SurveyArea;
  vaultFollowUp: string | null;
  childReaction: string | null;
  otherShare: string | null;
  quoteConsent: boolean;
  email: string | null;
  viewport: string | null;
};

export type SurveyParseResult =
  | { ok: true; value: ParsedSurvey }
  | { ok: false; error: string };

function oneOf<T extends string>(value: unknown, options: readonly T[]): T | null {
  return typeof value === "string" && (options as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

function optionalText(value: unknown): string | null | "invalid" {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return "invalid";
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > FEEDBACK_MESSAGE_MAX) return "invalid";
  return trimmed;
}

function optionalViewport(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > FEEDBACK_VIEWPORT_MAX) return null;
  return /^\d{2,5}x\d{2,5}$/.test(trimmed) ? trimmed : null;
}

export function surveyFollowUpAllowed(choice: SurveyReturn): boolean {
  return UNLIKELY.has(choice);
}

export function areaFollowUpAllowed(choice: SurveyArea): boolean {
  return choice === "needs_work";
}

export function parseSurveyBody(body: unknown): SurveyParseResult {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid request." };
  }
  const record = body as Record<string, unknown>;

  const returnLikelihood = oneOf(record.returnLikelihood, SURVEY_RETURN_OPTIONS);
  if (!returnLikelihood) return { ok: false, error: "Choose an answer to continue." };

  const academy = oneOf(record.academy, SURVEY_AREA_OPTIONS);
  const launchpad = oneOf(record.launchpad, SURVEY_AREA_OPTIONS);
  const vault = oneOf(record.vault, SURVEY_AREA_OPTIONS);
  if (!academy || !launchpad || !vault) {
    return { ok: false, error: "Choose an answer to continue." };
  }

  // Prefer quoteConsent. A cached survey page may still send praiseConsent.
  const quoteConsent =
    "quoteConsent" in record ? record.quoteConsent : record.praiseConsent;
  if (typeof quoteConsent !== "boolean") {
    return { ok: false, error: "Choose an answer to continue." };
  }

  const returnFollowUp = optionalText(record.returnFollowUp);
  const academyFollowUp = optionalText(record.academyFollowUp);
  const launchpadFollowUp = optionalText(record.launchpadFollowUp);
  const vaultFollowUp = optionalText(record.vaultFollowUp);
  const childReaction = optionalText(record.childReaction);
  const otherShare = optionalText(record.otherShare);
  if (
    [returnFollowUp, academyFollowUp, launchpadFollowUp, vaultFollowUp, childReaction, otherShare].includes(
      "invalid",
    )
  ) {
    return { ok: false, error: "That is too long." };
  }

  const rawEmail = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  if (rawEmail && !EMAIL_PATTERN.test(rawEmail)) {
    return { ok: false, error: "Enter a valid email address." };
  }

  return {
    ok: true,
    value: {
      returnLikelihood,
      returnFollowUp: surveyFollowUpAllowed(returnLikelihood)
        ? (returnFollowUp as string | null)
        : null,
      academy,
      academyFollowUp: areaFollowUpAllowed(academy) ? (academyFollowUp as string | null) : null,
      launchpad,
      launchpadFollowUp: areaFollowUpAllowed(launchpad)
        ? (launchpadFollowUp as string | null)
        : null,
      vault,
      vaultFollowUp: areaFollowUpAllowed(vault) ? (vaultFollowUp as string | null) : null,
      childReaction: childReaction as string | null,
      otherShare: otherShare as string | null,
      quoteConsent,
      email: normalizeEmailAddress(rawEmail) ?? null,
      viewport: optionalViewport(record.viewport),
    },
  };
}
