// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { canLaunchAcademyLesson } from "@/lib/academy/lessons/lesson-availability";
import {
  completeAcademyMilestone,
  defaultAcademyMilestones,
} from "@/lib/dashboard/academy-progress-storage";
import { createPhase1MilestoneScaffold } from "@/lib/dashboard/academy-state";
import {
  ACADEMY_TESTING_COMPLETE_SEEN_KEY,
  applyAcademyTestingCutoff,
  capAcademyTestingMilestoneId,
  isAcademyModule1Complete,
  isAcademyTestingModuleLocked,
  markAcademyTestingCompletePopupDismissed,
  shouldShowAcademyTestingCompletePopup,
} from "@/lib/dashboard/academy-testing-cutoff";
import { isModuleSignpostLocked } from "@/lib/dashboard/academy-state";
import { copyMatrix } from "@/constants/copyMatrix";

const cohorts = ["explorer", "pathfinder", "maverick"] as const;

function completeThrough(lastLesson: number) {
  let milestones = defaultAcademyMilestones();
  for (let id = 1; id <= lastLesson; id += 1) {
    milestones = completeAcademyMilestone(id, milestones);
  }
  return milestones;
}

afterEach(() => {
  window.localStorage.removeItem(ACADEMY_TESTING_COMPLETE_SEEN_KEY);
});

describe("Academy testing cutoff", () => {
  it("does not treat 6 of 9 Module 1 lessons as the end of Academy testing", () => {
    const afterLesson6 = completeThrough(6);

    expect(afterLesson6.find((node) => node.id === 6)?.status).toBe("completed");
    expect(afterLesson6.find((node) => node.id === 7)?.status).toBe("active");
    expect(isAcademyModule1Complete(afterLesson6)).toBe(false);
    expect(shouldShowAcademyTestingCompletePopup(afterLesson6)).toBe(false);
  });

  it("shows the end-of-Academy-testing popup only after all 9 Module 1 lessons", () => {
    const afterLesson9 = completeThrough(9);

    expect(isAcademyModule1Complete(afterLesson9)).toBe(true);
    expect(shouldShowAcademyTestingCompletePopup(afterLesson9)).toBe(true);
    expect(afterLesson9.find((node) => node.id === 9)?.status).toBe("completed");
    expect(afterLesson9.find((node) => node.id === 10)?.status).toBe("locked");
  });

  it("does not show the popup again after it is dismissed", () => {
    const afterLesson9 = completeThrough(9);
    markAcademyTestingCompletePopupDismissed();
    expect(shouldShowAcademyTestingCompletePopup(afterLesson9)).toBe(false);
  });

  it("keeps Module 2 and later modules locked for every cohort", () => {
    const afterLesson9 = completeThrough(9);

    for (const cohort of cohorts) {
      expect(isAcademyTestingModuleLocked(2)).toBe(true);
      expect(isModuleSignpostLocked(2, afterLesson9, cohort)).toBe(true);
      expect(isModuleSignpostLocked(3, afterLesson9, cohort)).toBe(true);
      expect(canLaunchAcademyLesson(10, "active", cohort)).toBe(false);
      expect(canLaunchAcademyLesson(10, "completed", cohort)).toBe(false);
      expect(canLaunchAcademyLesson(18, "locked", cohort)).toBe(false);
      expect(canLaunchAcademyLesson(9, "completed", cohort)).toBe(true);
    }
  });

  it("locks stored Module 2 progress even if a later lesson was marked active", () => {
    const unlocked = createPhase1MilestoneScaffold(10);
    const capped = applyAcademyTestingCutoff(unlocked);

    expect(capped.find((node) => node.id === 9)?.status).toBe("completed");
    expect(capped.find((node) => node.id === 10)?.status).toBe("locked");
    expect(capAcademyTestingMilestoneId(10)).toBe(9);
  });

  it("keeps the thank-you copy free of internal build labels", () => {
    const copy = copyMatrix.dashboard.academy.testingComplete;
    const text = `${copy.heading} ${copy.body} ${copy.cta} ${copy.closeAriaLabel}`;

    expect(copy.heading).toBe("You've reached the end of Academy testing!");
    expect(copy.cta).toBe("Keep exploring");
    expect(text).not.toMatch(/beta/i);
    expect(text).not.toMatch(/Module 2/i);
  });
});
