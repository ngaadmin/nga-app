import {
  parseEmailFromHash,
  urlWithoutHash,
  type LocationParts,
} from "@/lib/onboarding/signup-email-hash";

/**
 * Parent email from a go-live link (`#email=`). Kept in this tab only so it
 * can pre-fill the save screen after guest play. Never sent as a query param.
 */
export const BETA_PARENT_EMAIL_STORAGE_KEY = "nga_beta_parent_email_v1";

const CAPTURE_PATHS = ["/onboarding/start", "/beta/start"] as const;

function normalizePath(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/")
    ? pathname.slice(0, -1)
    : pathname;
}

export function isBetaEmailCapturePath(pathname: string): boolean {
  const path = normalizePath(pathname);
  return (CAPTURE_PATHS as readonly string[]).includes(path);
}

/** True when the hash has an `email` key, even if the value is empty or invalid. */
export function hashCarriesEmailKey(hash: string): boolean {
  return /(^|[#&])email(=|&|$)/.test(hash);
}

export type BetaEmailCapturePlan = {
  /** Valid email to store. Null when the hash has no usable address. */
  email: string | null;
  /** Write `email` into sessionStorage. */
  persist: boolean;
  /** Remove the hash from the address bar. */
  stripHash: boolean;
};

/**
 * What to do with `#email=` on the guest start pages.
 * Other pages (including `/onboarding/sign-up?as=parent`) are left alone.
 */
export function planBetaParentEmailCapture(
  location: LocationParts,
): BetaEmailCapturePlan {
  if (!isBetaEmailCapturePath(location.pathname)) {
    return { email: null, persist: false, stripHash: false };
  }
  if (!location.hash || !hashCarriesEmailKey(location.hash)) {
    return { email: null, persist: false, stripHash: false };
  }
  const email = parseEmailFromHash(location.hash);
  return {
    email,
    persist: Boolean(email),
    stripHash: true,
  };
}

export function readStoredBetaParentEmail(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(BETA_PARENT_EMAIL_STORAGE_KEY);
    if (!raw) return null;
    return parseEmailFromHash(`email=${encodeURIComponent(raw)}`);
  } catch {
    return null;
  }
}

export function storeBetaParentEmail(email: string): void {
  if (typeof window === "undefined") return;
  const clean = parseEmailFromHash(`email=${encodeURIComponent(email.trim())}`);
  if (!clean) return;
  try {
    window.sessionStorage.setItem(BETA_PARENT_EMAIL_STORAGE_KEY, clean);
  } catch {
    // Private mode can reject storage. The field stays editable.
  }
}

export function clearStoredBetaParentEmail(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(BETA_PARENT_EMAIL_STORAGE_KEY);
  } catch {
    // Nothing else to clear.
  }
}

/**
 * Read `#email=` on `/onboarding/start` or `/beta/start`, store a valid
 * address, and strip the hash. Later calls in the same tab return the stored
 * address after the hash is gone (including after guest play).
 */
export function takeBetaParentEmailPrefill(): string | null {
  if (typeof window === "undefined") return null;
  const plan = planBetaParentEmailCapture(window.location);
  if (plan.persist && plan.email) {
    storeBetaParentEmail(plan.email);
  }
  if (plan.stripHash) {
    window.history.replaceState(
      window.history.state,
      "",
      urlWithoutHash(window.location),
    );
  }
  return readStoredBetaParentEmail();
}
