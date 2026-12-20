import { normalizeEmailAddress } from "@/lib/validation/email";

/** Invite address captured from `#email=` so guests are tagged without a form field. */
export const BETA_INVITE_EMAIL_STORAGE_KEY = "nga_beta_invite_email";

/** Read `#email=name@example.com` from a location hash. Invalid values are ignored. */
export function parseInviteEmailHash(hash: string): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return null;
  try {
    const email = new URLSearchParams(raw).get("email");
    return normalizeEmailAddress(email) ?? null;
  } catch {
    return null;
  }
}

export function readStoredInviteEmail(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return normalizeEmailAddress(window.sessionStorage.getItem(BETA_INVITE_EMAIL_STORAGE_KEY)) ?? null;
  } catch {
    return null;
  }
}

/** Save a typed parent email for this tab. Invalid values are ignored. */
export function rememberInviteEmail(email: string): string | null {
  const found = normalizeEmailAddress(email) ?? null;
  if (!found) return readStoredInviteEmail();
  if (typeof window === "undefined") return found;
  try {
    window.sessionStorage.setItem(BETA_INVITE_EMAIL_STORAGE_KEY, found);
  } catch {
    return found;
  }
  return found;
}

/**
 * When the hash carries an invite address, remember it for this tab.
 * A later page without the hash keeps the saved address.
 */
export function rememberInviteEmailFromHash(hash: string): string | null {
  const found = parseInviteEmailHash(hash);
  if (!found) return readStoredInviteEmail();
  return rememberInviteEmail(found);
}
