import { parseEmailFromHash } from "@/lib/onboarding/signup-email-hash";

/** Public placeholder for the beta welcome emails. */
export const BETA_START_PATH = "/beta/start" as const;

/**
 * Where Start here goes. Same path as ONBOARDING_START_PATH, kept here so the
 * beta page does not pull guest session code into the browser.
 */
export const BETA_ONBOARDING_START_PATH = "/onboarding/start" as const;

/**
 * Builds the Start here href from a URL hash such as `#email=parent%40example.com`.
 *
 * Uses the same hash parser as parent registration (PR #113): percent escapes
 * are decoded, a literal `+` stays a plus, and anything that is not a single
 * valid email is ignored. The address is written back only as a hash fragment,
 * never as a query param, so it is not sent to the server or written to logs.
 * `?beta=1` is only a marker that this start came from the beta page.
 */
export function onboardingStartHrefFromHash(hash: string): string {
  const email = parseEmailFromHash(hash);
  const path = `${BETA_ONBOARDING_START_PATH}?beta=1`;
  if (!email) return path;
  return `${path}#email=${encodeURIComponent(email)}`;
}
