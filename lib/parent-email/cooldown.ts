/** Server and client share this. Resend is refused until the window has passed. */
export const PARENT_EMAIL_RESEND_COOLDOWN_MS = 60_000;

/**
 * Epoch ms when another send is allowed, or null when a send can go now.
 * A missing or unparseable last-sent time does not start a cooldown.
 */
export function resendReadyAt(lastSentAt: string | null | undefined, nowMs: number): number | null {
  if (!lastSentAt) return null;
  const sent = Date.parse(lastSentAt);
  if (Number.isNaN(sent)) return null;
  const ready = sent + PARENT_EMAIL_RESEND_COOLDOWN_MS;
  return ready > nowMs ? ready : null;
}
