export type ParentEmailStatus = "unverified" | "verified" | "bounced";

export type BounceEvent = {
  emailId: string;
  recipients: string[];
};

/** Pull email.bounced fields. Other event types return null. */
export function readBounceEvent(event: unknown): BounceEvent | null {
  if (!event || typeof event !== "object") return null;
  const record = event as { type?: unknown; data?: unknown };
  if (record.type !== "email.bounced") return null;
  const data = record.data;
  if (!data || typeof data !== "object") return null;
  const body = data as { email_id?: unknown; to?: unknown };
  const emailId = typeof body.email_id === "string" ? body.email_id.trim() : "";
  if (!emailId) return null;
  const recipients = Array.isArray(body.to)
    ? body.to
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean)
    : [];
  return { emailId, recipients };
}

/**
 * Mark bounced only when this send was to the parent's current address.
 * A bounce for an address they already replaced is ignored.
 * Recipients, when Resend includes them, must include that address.
 */
export function shouldMarkParentEmailBounced(input: {
  recipients: string[];
  sentTo: string | null;
  currentEmail: string | null;
}): boolean {
  const sent = input.sentTo?.trim().toLowerCase() ?? "";
  const current = input.currentEmail?.trim().toLowerCase() ?? "";
  if (!sent || sent !== current) return false;
  if (input.recipients.length === 0) return true;
  return input.recipients.some((recipient) => recipient.trim().toLowerCase() === current);
}
