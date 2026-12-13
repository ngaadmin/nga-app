import { describe, expect, it } from "vitest";
import { GUEST_LAUNCHPAD_LAST_FREE_LEVEL, guestLaunchpadNeedsAccount } from "@/lib/launchpad/guest-gate";

describe("guest Launchpad account gate", () => {
  it("stays open through Level 3 and closes at Level 4", () => {
    expect(GUEST_LAUNCHPAD_LAST_FREE_LEVEL).toBe(3);
    for (const level of [1, 2, 3]) {
      expect(guestLaunchpadNeedsAccount({ screen: "corridor", level })).toBe(false);
      expect(guestLaunchpadNeedsAccount({ screen: "doors", level })).toBe(false);
      expect(guestLaunchpadNeedsAccount({ screen: "workbook", level })).toBe(false);
    }
    for (const level of [4, 5, 7]) {
      expect(guestLaunchpadNeedsAccount({ screen: "corridor", level })).toBe(true);
      expect(guestLaunchpadNeedsAccount({ screen: "doors", level })).toBe(true);
      expect(guestLaunchpadNeedsAccount({ screen: "workbook", level })).toBe(true);
    }
    expect(guestLaunchpadNeedsAccount({ screen: "lift", from: 1 })).toBe(false);
    expect(guestLaunchpadNeedsAccount({ screen: "lift", from: 2 })).toBe(false);
    expect(guestLaunchpadNeedsAccount({ screen: "lift", from: 3 })).toBe(true);
    expect(guestLaunchpadNeedsAccount({ screen: "lift", from: 3, rooftop: true })).toBe(true);
    expect(guestLaunchpadNeedsAccount({ screen: "rooftop" })).toBe(true);
    expect(guestLaunchpadNeedsAccount({ screen: "home" })).toBe(false);
    expect(guestLaunchpadNeedsAccount({ screen: "building" })).toBe(false);
  });
});
