import type { MasteryCohort } from "@/lib/dashboard/mastery-cohort";

/** One profile in the switcher list: the parent or one linked child. */
export type HouseholdProfile = {
  userId: string;
  name: string;
  role: "parent" | "child";
  /** Track for children. Null for the parent. */
  cohort: MasteryCohort | null;
  isCurrent: boolean;
};

export type HouseholdProfiles = {
  currentUserId: string;
  profiles: HouseholdProfile[];
  /**
   * Parents only: how many active children are linked (for the Parent Hub
   * subtitle). A parent's `profiles` holds only their own row; child rows are
   * never sent to a parent, so no parent-to-child switch can be offered.
   */
  linkedChildCount?: number;
};

/** Active linked children for the Parent Hub subtitle, or null if unknown. */
export function householdChildCount(
  household: HouseholdProfiles | null | undefined,
): number | null {
  if (!household) return null;
  if (typeof household.linkedChildCount === "number") {
    return household.linkedChildCount;
  }
  return household.profiles.filter((profile) => profile.role === "child").length;
}

/**
 * Switching between profiles is not built. Parent and child are separate
 * Auth users. Until a real switch exists, no switch list is shown: a child
 * is not offered their parent as a greyed row, and a parent is never offered
 * a child (COPPA).
 */
export const PROFILE_SWITCHING_AVAILABLE = false;

export type HouseholdProfileRow = {
  id: string;
  username: string | null;
  account_role: string | null;
  account_status: string | null;
  curriculum_cohort: string | null;
};

function asCohort(value: string | null): MasteryCohort | null {
  return value === "explorer" || value === "pathfinder" || value === "maverick"
    ? value
    : null;
}

/**
 * Who the switcher may list.
 *
 * A signed-in parent never gets child rows (COPPA: no parent-to-child
 * switching). They get only their own row plus `linkedChildCount`, and only
 * when at least one active child is linked.
 *
 * A signed-in child gets no switch list. Their parent is not sent as a row,
 * and siblings are never included. Single-profile accounts keep the plain
 * avatar.
 */
export function buildHouseholdProfiles(input: {
  currentUserId: string;
  parent: HouseholdProfileRow | null;
  children: HouseholdProfileRow[];
}): HouseholdProfiles | null {
  const { currentUserId } = input;
  if (!currentUserId) return null;

  const profiles: HouseholdProfile[] = [];
  const parent = input.parent;
  if (
    parent &&
    parent.account_role === "parent_master" &&
    parent.username?.trim()
  ) {
    profiles.push({
      userId: parent.id,
      name: parent.username.trim(),
      role: "parent",
      cohort: null,
      isCurrent: parent.id === currentUserId,
    });
  }

  const seen = new Set(profiles.map((profile) => profile.userId));
  const callerIsChild = input.children.some(
    (row) => row.id === currentUserId && row.account_role === "child",
  );
  const children = input.children
    .filter((row) => !callerIsChild || row.id === currentUserId)
    .filter(
      (row) =>
        row.account_role === "child" &&
        Boolean(row.username?.trim()) &&
        (row.account_status === "active" || row.id === currentUserId),
    )
    .sort((a, b) =>
      String(a.username).localeCompare(String(b.username), "en", {
        sensitivity: "base",
      }),
    );
  for (const row of children) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    profiles.push({
      userId: row.id,
      name: String(row.username).trim(),
      role: "child",
      cohort: asCohort(row.curriculum_cohort),
      isCurrent: row.id === currentUserId,
    });
  }

  if (!profiles.some((profile) => profile.isCurrent)) return null;
  if (profiles.length < 2) return null;
  const callerIsParent = profiles.some(
    (profile) => profile.isCurrent && profile.role === "parent",
  );
  if (callerIsParent) {
    return {
      currentUserId,
      profiles: profiles.filter((profile) => profile.isCurrent),
      linkedChildCount: profiles.filter((profile) => profile.role === "child").length,
    };
  }
  // A child is not given a switch list. Their parent is not a row, and
  // siblings were already excluded above.
  return null;
}
