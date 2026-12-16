import { BETA_START_PATH } from "@/lib/beta/start-link";
import { BETA_TERMS_PATH, PRIVACY_POLICY_PATH } from "@/lib/legal/paths";

const BETA_SURVEY_PATH = "/beta/survey";

const PUBLIC_APP_PATHS: ReadonlySet<string> = new Set([
  PRIVACY_POLICY_PATH,
  BETA_TERMS_PATH,
  BETA_START_PATH,
  BETA_SURVEY_PATH,
]);

/**
 * Routes that must stay reachable with no session.
 * Middleware must not send these through an auth redirect.
 */
export function isPublicAppPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  return PUBLIC_APP_PATHS.has(normalized);
}
