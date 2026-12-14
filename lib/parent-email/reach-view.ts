import { level4NeedsParentEmail, type AgeBucket } from "@/lib/onboarding/age-bucket";

export type ParentEmailPlacement = "academy" | "settings" | "approval";

export type ParentEmailReachStatus = "unverified" | "verified" | "bounced" | "ask";

export type ParentEmailReachView = {
  status: ParentEmailReachStatus;
  resendAvailableAt: string | null;
  /** Parent account already exists, so a change needs their password. */
  requirePassword: boolean;
  /** A message was stored, so Send again has something to send. */
  canResend: boolean;
};

/**
 * What the shared parent-email card shows.
 * A linked parent always gets the change form (with their password) on
 * Settings and the Level 4 stop. Academy stays quiet unless a send is
 * still unverified or bounced. No linked parent, and not an adult, gets
 * the first-email form.
 */
export function parentEmailReachView(input: {
  placement: ParentEmailPlacement;
  bucket: AgeBucket | null;
  hasParent: boolean;
  rowStatus: "unverified" | "verified" | "bounced" | null;
  resendAvailableAt: string | null;
}): ParentEmailReachView | null {
  const needsEmail = level4NeedsParentEmail(input.bucket, input.hasParent);
  const status: ParentEmailReachStatus | null =
    input.rowStatus ?? (needsEmail ? "ask" : null) ?? (input.hasParent ? "verified" : null);
  if (!status) return null;
  if (input.placement === "academy" && status !== "unverified" && status !== "bounced") {
    return null;
  }
  if (input.placement === "settings" && status === "ask") return null;
  const hasRow = input.rowStatus !== null;
  return {
    status,
    resendAvailableAt: hasRow ? input.resendAvailableAt : null,
    requirePassword: input.hasParent,
    canResend: hasRow && status !== "ask",
  };
}
