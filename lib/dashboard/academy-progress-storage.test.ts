import { describe, expect, it } from "vitest";
import { canLaunchAcademyLesson } from "@/lib/academy/lessons/registry";
import {
  completeAcademyMilestone,
  defaultAcademyMilestones,
} from "@/lib/dashboard/academy-progress-storage";
import {
  createPhase1MilestoneScaffold,
  isModuleCloserCompleted,
} from "@/lib/dashboard/academy-state";

function statusById(
  milestones: ReturnType<typeof defaultAcademyMilestones>,
  id: number,
) {
  return milestones.find((node) => node.id === id)?.status;
}

describe("defaultAcademyMilestones", () => {
  it("opens only lesson 1 for a new profile", () => {
    const milestones = defaultAcademyMilestones();

    expect(statusById(milestones, 1)).toBe("active");
    expect(statusById(milestones, 2)).toBe("locked");
    expect(statusById(milestones, 3)).toBe("locked");
    expect(statusById(milestones, 4)).toBe("locked");
    expect(milestones.filter((node) => node.status === "active")).toHaveLength(1);
    expect(
      canLaunchAcademyLesson(1, "active", "explorer"),
    ).toBe(true);
    expect(
      canLaunchAcademyLesson(2, "locked", "explorer"),
    ).toBe(false);
  });
});

describe("completeAcademyMilestone", () => {
  it("unlocks the next lesson and keeps the finished one replayable", () => {
    const afterLesson1 = completeAcademyMilestone(1, defaultAcademyMilestones());

    expect(statusById(afterLesson1, 1)).toBe("completed");
    expect(statusById(afterLesson1, 2)).toBe("active");
    expect(statusById(afterLesson1, 3)).toBe("locked");
    expect(
      canLaunchAcademyLesson(1, "completed", "explorer"),
    ).toBe(true);
    expect(
      canLaunchAcademyLesson(2, "active", "explorer"),
    ).toBe(true);
    expect(
      canLaunchAcademyLesson(3, "locked", "explorer"),
    ).toBe(false);
  });

  it("does not lock later lessons or wipe progress on replay", () => {
    const afterLesson2 = completeAcademyMilestone(
      2,
      completeAcademyMilestone(1, defaultAcademyMilestones()),
    );
    const afterReplay = completeAcademyMilestone(1, afterLesson2);

    expect(statusById(afterReplay, 1)).toBe("completed");
    expect(statusById(afterReplay, 2)).toBe("completed");
    expect(statusById(afterReplay, 3)).toBe("active");
    expect(statusById(afterReplay, 4)).toBe("locked");
    expect(afterReplay).toEqual(afterLesson2);
    expect(
      canLaunchAcademyLesson(3, "active", "explorer"),
    ).toBe(true);
    expect(
      canLaunchAcademyLesson(3, "active", "pathfinder"),
    ).toBe(true);
    expect(
      canLaunchAcademyLesson(3, "active", "maverick"),
    ).toBe(true);
  });

  it("opens lesson 6 after lesson 5 is completed", () => {
    let milestones = defaultAcademyMilestones();
    for (let id = 1; id <= 5; id += 1) {
      milestones = completeAcademyMilestone(id, milestones);
    }

    expect(statusById(milestones, 5)).toBe("completed");
    expect(statusById(milestones, 6)).toBe("active");
    expect(canLaunchAcademyLesson(6, "active", "explorer")).toBe(true);
  });
});

describe("module closer (lesson 9)", () => {
  it("marks the module gold only after lesson 9 is completed", () => {
    expect(isModuleCloserCompleted(1, defaultAcademyMilestones())).toBe(false);
    expect(
      isModuleCloserCompleted(1, createPhase1MilestoneScaffold(9)),
    ).toBe(false);
    expect(
      isModuleCloserCompleted(1, createPhase1MilestoneScaffold(10)),
    ).toBe(true);
    expect(
      isModuleCloserCompleted(2, createPhase1MilestoneScaffold(10)),
    ).toBe(false);
  });

  it("does not unlock Module 2 after lesson 9", () => {
    let milestones = defaultAcademyMilestones();
    for (let id = 1; id <= 9; id += 1) {
      milestones = completeAcademyMilestone(id, milestones);
    }

    expect(statusById(milestones, 9)).toBe("completed");
    expect(statusById(milestones, 10)).toBe("locked");
    expect(canLaunchAcademyLesson(10, "locked", "explorer")).toBe(false);
    expect(canLaunchAcademyLesson(10, "locked", "pathfinder")).toBe(false);
    expect(canLaunchAcademyLesson(10, "locked", "maverick")).toBe(false);
  });
});
