type AcademyTestingMilestone = {
  id: number;
  status: "active" | "locked" | "completed";
};

/**
 * Academy testing on this build stops at the end of Module 1.
 * Lessons 1–9 stay playable. Module 2 and every later module stay locked
 * for Explorer, Pathfinder, and Maverick, even if later lesson content exists.
 */
export const ACADEMY_TESTING_LAST_MODULE = 1;
export const ACADEMY_TESTING_LAST_MILESTONE_ID = 9;
export const ACADEMY_MODULE_1_MILESTONE_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const ACADEMY_TESTING_COMPLETE_SEEN_KEY =
  "nga_academy_testing_complete_seen_v1";

export function isAcademyTestingModuleLocked(moduleNumber: number): boolean {
  return moduleNumber > ACADEMY_TESTING_LAST_MODULE;
}

export function isAcademyMilestoneBeyondTestingCutoff(
  milestoneId: number,
): boolean {
  return milestoneId > ACADEMY_TESTING_LAST_MILESTONE_ID;
}

/** True only when every Module 1 lesson (1–9) is completed. Six of nine is not enough. */
export function isAcademyModule1Complete(
  milestones: readonly Pick<AcademyTestingMilestone, "id" | "status">[],
): boolean {
  return ACADEMY_MODULE_1_MILESTONE_IDS.every((id) =>
    milestones.some((node) => node.id === id && node.status === "completed"),
  );
}

/** Keep Module 2+ locked in stored progress after the Module 1 cutoff. */
export function applyAcademyTestingCutoff<T extends AcademyTestingMilestone>(
  milestones: readonly T[],
): T[] {
  return milestones.map((node) =>
    isAcademyMilestoneBeyondTestingCutoff(node.id)
      ? { ...node, status: "locked" as const }
      : node,
  );
}

/**
 * Penny and the map stay on Lesson 9 once Module 1 is finished.
 * A continue target past the cutoff would otherwise land on locked Module 2.
 */
export function capAcademyTestingMilestoneId(
  milestoneId: number | null,
): number | null {
  if (milestoneId == null) return null;
  if (isAcademyMilestoneBeyondTestingCutoff(milestoneId)) {
    return ACADEMY_TESTING_LAST_MILESTONE_ID;
  }
  return milestoneId;
}

export function hasDismissedAcademyTestingCompletePopup(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(ACADEMY_TESTING_COMPLETE_SEEN_KEY) === "1";
}

export function markAcademyTestingCompletePopupDismissed(): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACADEMY_TESTING_COMPLETE_SEEN_KEY, "1");
}

export function clearAcademyTestingCompletePopupDismissed(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ACADEMY_TESTING_COMPLETE_SEEN_KEY);
}

/**
 * Show the end-of-Academy-testing card only after Lessons 1–9 are all done
 * and the learner has not already dismissed it. Completing Lesson 6 must not
 * open it.
 */
export function shouldShowAcademyTestingCompletePopup(
  milestones: readonly Pick<AcademyTestingMilestone, "id" | "status">[],
): boolean {
  return (
    isAcademyModule1Complete(milestones) &&
    !hasDismissedAcademyTestingCompletePopup()
  );
}
