/**
 * Guests play Launchpad Levels 1 and 2 on this device.
 * The lift or door past Level 2 asks them to create an account, and blocks
 * Level 3, Level 4, and the rooftop. Signed-in learners are not gated here.
 */
export const GUEST_LAUNCHPAD_LAST_FREE_LEVEL = 2;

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
