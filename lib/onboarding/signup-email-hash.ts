/**
 * Stricter than the shared EMAIL_PATTERN, used only for the go-live link
 * pre-fill. Allows letters, digits and . _ % + - in the local part, and
 * letters, digits and . - in the domain (which must end in a 2+ letter TLD or
 * punycode). Rejects < > quotes, backslash, spaces, control characters and
 * other punctuation. Plus addressing (name+tag@) is allowed.
 */
const PREFILL_EMAIL_PATTERN =
  /^[a-z0-9._%+-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,}|xn--[a-z0-9-]+)$/;

/** Longest email address accepted (RFC 5321). */
export const SIGNUP_EMAIL_HASH_MAX_LENGTH = 254;

const PARENT_SIGNUP_PATH = "/onboarding/sign-up";

export type LocationParts = {
  pathname: string;
  search: string;
  hash: string;
};

export function isParentSignup(pathname: string, search: string): boolean {
  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  if (path !== PARENT_SIGNUP_PATH) return false;
  const values = new URLSearchParams(search).getAll("as");
  return values.length === 1 && (values[0] ?? "").trim().toLowerCase() === "parent";
}

/**
 * Reads `email` from a URL hash such as `#email=parent%40example.com`.
 * Decodes percent escapes only: a literal `+` stays a `+` (plus addressing),
 * it is never turned into a space. Returns null when missing, malformed,
 * too long, or not email-shaped.
 */
export function parseEmailFromHash(hash: string): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return null;

  let found: string | null = null;
  for (const pair of raw.split("&")) {
    const eq = pair.indexOf("=");
    if (eq < 0) continue;
    if (pair.slice(0, eq) !== "email") continue;
    if (found !== null) return null; // repeated key: ambiguous, ignore
    found = pair.slice(eq + 1);
  }
  if (found === null) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(found);
  } catch {
    return null;
  }

  const email = decoded.trim().toLowerCase();
  if (!email || email.length > SIGNUP_EMAIL_HASH_MAX_LENGTH) return null;
  if (!PREFILL_EMAIL_PATTERN.test(email)) return null;
  return email;
}

/**
 * The email to pre-fill on parent registration, only when the page is
 * `/onboarding/sign-up?as=parent` and the hash carries a valid email.
 * Anything else (learner sign-up, other pages) gives null.
 */
export function readParentSignupEmailHash(location: LocationParts): string | null {
  if (!isParentSignup(location.pathname, location.search)) return null;
  return parseEmailFromHash(location.hash);
}

/** Same URL without the hash. Keeps the path and `?as=parent`. */
export function urlWithoutHash(location: LocationParts): string {
  return `${location.pathname}${location.search}`;
}

type RememberedPrefill = { key: string; email: string | null };

let remembered: RememberedPrefill | null = null;

/**
 * Browser entry point. Reads the hash once, remembers the result for this
 * exact URL, then removes the hash from the address bar.
 *
 * React Strict Mode (development) mounts, unmounts and remounts a component,
 * which resets its state and runs effects twice. Remembering the result means
 * the second run still returns the email after the hash is gone. The memory is
 * in this tab only, is keyed by path and query, and is cleared by a reload.
 */
export function takeParentSignupEmailPrefill(): string | null {
  if (typeof window === "undefined") return null;
  const location = window.location;
  const key = urlWithoutHash(location);

  if (location.hash) {
    const email = readParentSignupEmailHash(location);
    // `#email=...`, `#email=` (empty) and a bare `#email` all count.
    const carriesEmailKey = /(^|[#&])email(=|&|$)/.test(location.hash);
    if (carriesEmailKey && isParentSignup(location.pathname, location.search)) {
      remembered = { key, email };
      window.history.replaceState(
        window.history.state,
        "",
        urlWithoutHash(location),
      );
    }
    return email;
  }

  if (remembered && remembered.key === key && isParentSignup(location.pathname, location.search)) {
    return remembered.email;
  }
  return null;
}

/** Test helper. */
export function forgetParentSignupEmailPrefill(): void {
  remembered = null;
}
