import { describe, expect, it } from "vitest";
import {
  PROFILE_SWITCHING_AVAILABLE,
  buildHouseholdProfiles,
  householdChildCount,
  type HouseholdProfileRow,
} from "@/lib/profile-switcher/household-profiles";
import { mergePageIntroFlags } from "@/lib/dashboard/page-intro-flags";
import { parsePageIntroSeenStore } from "@/lib/dashboard/page-intro-seen";

const parent: HouseholdProfileRow = {
  id: "p1",
  username: "qaparent",
  account_role: "parent_master",
  account_status: "active",
  curriculum_cohort: null,
};
const kid = (
  id: string,
  username: string,
  cohort: string,
  status = "active",
): HouseholdProfileRow => ({
  id,
  username,
  account_role: "child",
  account_status: status,
  curriculum_cohort: cohort,
});

describe("buildHouseholdProfiles", () => {
  it("never sends child rows to a parent: only their own row and a child count", () => {
    const result = buildHouseholdProfiles({
      currentUserId: "p1",
      parent,
      children: [kid("c2", "zed", "pathfinder"), kid("c1", "amy", "explorer")],
    });
    expect(result?.profiles.map((p) => [p.name, p.role, p.isCurrent])).toEqual([
      ["qaparent", "parent", true],
    ]);
    expect(result?.profiles.some((p) => p.role === "child")).toBe(false);
    expect(result?.linkedChildCount).toBe(2);
    expect(householdChildCount(result)).toBe(2);
  });

  it("gives a signed-in child no switch list, so the parent and siblings are not rows", () => {
    const withSibling = buildHouseholdProfiles({
      currentUserId: "c1",
      parent,
      children: [kid("c1", "amy", "explorer"), kid("c2", "zed", "maverick")],
    });
    const withParent = buildHouseholdProfiles({
      currentUserId: "c1",
      parent,
      children: [kid("c1", "amy", "explorer")],
    });
    expect(withSibling).toBeNull();
    expect(withParent).toBeNull();
    expect(householdChildCount(withParent)).toBeNull();
  });

  it("leaves out children still waiting for approval, unless that is the caller", () => {
    const result = buildHouseholdProfiles({
      currentUserId: "p1",
      parent,
      children: [
        kid("c1", "amy", "explorer"),
        kid("c3", "waiting", "explorer", "pending_parent_consent"),
      ],
    });
    expect(result?.profiles.map((p) => p.userId)).toEqual(["p1"]);
    expect(result?.linkedChildCount).toBe(1);
  });

  it("returns null for a parent with no linked children (no switcher)", () => {
    expect(
      buildHouseholdProfiles({ currentUserId: "p1", parent, children: [] }),
    ).toBeNull();
  });

  it("returns null when the caller is not in the household", () => {
    expect(
      buildHouseholdProfiles({
        currentUserId: "stranger",
        parent,
        children: [kid("c1", "amy", "explorer")],
      }),
    ).toBeNull();
  });

  it("counts nothing when there is no household", () => {
    expect(householdChildCount(null)).toBeNull();
  });

  it("keeps switching off, so no coming-soon profile list is offered", () => {
    expect(PROFILE_SWITCHING_AVAILABLE).toBe(false);
  });
});

describe("profile switcher tip seen flag", () => {
  it("is kept by merge and parse, and never flips back", () => {
    expect(mergePageIntroFlags({ profileSwitcherTip: true }, null)).toEqual({
      profileSwitcherTip: true,
    });
    expect(
      mergePageIntroFlags({ medals: true }, { profileSwitcherTip: true }),
    ).toEqual({ medals: true, profileSwitcherTip: true });
    const store = parsePageIntroSeenStore(
      JSON.stringify({ "user:1": { profileSwitcherTip: true } }),
    );
    expect(store["user:1"]?.profileSwitcherTip).toBe(true);
  });
});
