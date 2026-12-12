/**
 * Guests play Launchpad Levels 1, 2, and 3 on this device.
 * Level 4 is the account gate, the same floor where a signed-in learner
 * stops for parent approval.
 */
export const GUEST_LAUNCHPAD_LAST_FREE_LEVEL = 3;

type GuestGateScreen =
  | { screen: "corridor" | "doors" | "workbook"; level: number }
  | { screen: "lift"; from: number; rooftop?: boolean }
  | { screen: "rooftop" }
  | { screen: "home" | "onboarding" | "building" };

/** True when this next screen is past the floors a guest can play. */
export function guestLaunchpadNeedsAccount(next: GuestGateScreen): boolean {
  if (next.screen === "corridor" || next.screen === "doors" || next.screen === "workbook") {
    return next.level > GUEST_LAUNCHPAD_LAST_FREE_LEVEL;
  }
  if (next.screen === "lift") {
    if (next.rooftop) return true;
    return next.from >= GUEST_LAUNCHPAD_LAST_FREE_LEVEL;
  }
  if (next.screen === "rooftop") return true;
  return false;
}
