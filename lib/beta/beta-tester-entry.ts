/** Query flag carried from /beta/start into account creation. */
export const BETA_TESTER_QUERY = "beta";

/** Survives the onboarding steps after /beta/start. Not a profile field. */
export const BETA_TESTER_ENTRY_KEY = "nga_beta_tester_entry";

export function isBetaTesterQuery(value: string | null | undefined): boolean {
  return value === "1";
}

export function rememberBetaTesterEntry(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(BETA_TESTER_ENTRY_KEY, "1");
}

export function readBetaTesterEntry(): boolean {
  if (typeof window === "undefined") return false;
  return window.sessionStorage.getItem(BETA_TESTER_ENTRY_KEY) === "1";
}
