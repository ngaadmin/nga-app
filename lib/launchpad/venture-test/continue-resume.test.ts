import { describe, expect, it } from "vitest";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import { PARENT_APPROVAL_GATED_BRONZE_ID } from "@/lib/launchpad/parent-approval/config";
import {
  continueResumeHitsParentApprovalGate,
  parseResumeCursor,
  resolveContinueResume,
  taskStateForSave,
} from "@/lib/launchpad/venture-test/continue-resume";
import { parseVentureTestProgress } from "@/lib/launchpad/venture-test/venture-test-storage";
import {
  EMPTY_VENTURE_TEST_PROGRESS,
  allTasksCompleteProgress,
  type VentureTestProgress,
} from "@/lib/launchpad/venture-test/venture-test-progress";

const dog = launchpadTestVentureSeed("dog-walking");
const lawn = launchpadTestVentureSeed("lawn-mowing");

function taskIdsThroughBronze(floors: typeof dog.floors, bronzeId: string): string[] {
  const ids: string[] = [];
  for (const floor of floors) {
    for (const silver of floor.silvers) {
      for (const bronze of silver.bronzes) {
        ids.push(...bronze.tasks.map((task) => task.id));
        if (bronze.id === bronzeId) return ids;
      }
    }
  }
  throw new Error(`Unknown bronze ${bronzeId}`);
}

function readyForTellPeople(): string[] {
  const sales = dog.floors.find((floor) => floor.level === 4)!;
  const marketing = sales.silvers.find((silver) => silver.id === "l4-s1")!;
  const earlier = marketing.bronzes
    .filter((bronze) => bronze.id === "l4-s1-b1" || bronze.id === "l4-s1-b2")
    .flatMap((bronze) => bronze.tasks.map((task) => task.id));
  const throughL3 = dog.floors
    .filter((floor) => floor.level <= 3)
    .flatMap((floor) => floor.silvers.flatMap((silver) => silver.bronzes.flatMap((bronze) => bronze.tasks.map((task) => task.id))));
  return [...throughL3, ...earlier];
}

describe("resolveContinueResume", () => {
  it("resumes the mid-step bronze page the learner left", () => {
    const progress: VentureTestProgress = {
      completedTaskIds: taskIdsThroughBronze(dog.floors, "l1-s1-b3"),
      resume: { bronzeId: "l1-s2-b1", taskIndex: 0, page: 2 },
    };
    expect(resolveContinueResume({ progress, floors: dog.floors, onboardingSeen: true })).toEqual({
      screen: "workbook",
      level: 1,
      silverId: "l1-s2",
      bronzeId: "l1-s2-b1",
      index: 0,
      page: 2,
    });
  });

  it("opens the next incomplete bronze after the previous one is finished", () => {
    const progress: VentureTestProgress = {
      completedTaskIds: taskIdsThroughBronze(dog.floors, "l1-s1-b1"),
      resume: { bronzeId: "l1-s1-b1", taskIndex: 0 },
    };
    expect(resolveContinueResume({ progress, floors: dog.floors, onboardingSeen: true })).toEqual({
      screen: "workbook",
      level: 1,
      silverId: "l1-s1",
      bronzeId: "l1-s1-b2",
      index: 0,
    });
  });

  it("keeps each starter kit on its own last step after switching kits", () => {
    const dogProgress: VentureTestProgress = {
      completedTaskIds: taskIdsThroughBronze(dog.floors, "l1-s1-b1"),
      resume: { bronzeId: "l1-s1-b2", taskIndex: 0 },
    };
    const lawnProgress: VentureTestProgress = {
      completedTaskIds: taskIdsThroughBronze(lawn.floors, "l1-s1-b2"),
      resume: { bronzeId: "l1-s1-b3", taskIndex: 0 },
    };
    expect(resolveContinueResume({ progress: dogProgress, floors: dog.floors, onboardingSeen: true })).toMatchObject({
      bronzeId: "l1-s1-b2",
    });
    expect(resolveContinueResume({ progress: lawnProgress, floors: lawn.floors, onboardingSeen: true })).toMatchObject({
      bronzeId: "l1-s1-b3",
    });
  });

  it("falls back to onboarding when the kit has not started, and to the building when only the intro was seen", () => {
    expect(
      resolveContinueResume({ progress: EMPTY_VENTURE_TEST_PROGRESS, floors: dog.floors, onboardingSeen: false }),
    ).toEqual({ screen: "onboarding" });
    expect(
      resolveContinueResume({ progress: EMPTY_VENTURE_TEST_PROGRESS, floors: dog.floors, onboardingSeen: true }),
    ).toEqual({ screen: "building" });
  });

  it("falls back to the building when the business is fully completed", () => {
    const progress = { ...allTasksCompleteProgress(dog.floors), complete: true as const };
    expect(resolveContinueResume({ progress, floors: dog.floors, onboardingSeen: true })).toEqual({ screen: "building" });
  });

  it("lands on the Level 4 parent-approval door and does not skip past it", () => {
    const progress: VentureTestProgress = { completedTaskIds: readyForTellPeople() };
    const target = resolveContinueResume({ progress, floors: dog.floors, onboardingSeen: true });
    expect(target).toMatchObject({
      screen: "workbook",
      level: 4,
      silverId: "l4-s1",
      bronzeId: PARENT_APPROVAL_GATED_BRONZE_ID,
    });
    expect(continueResumeHitsParentApprovalGate(target)).toBe(true);
    expect(target).not.toMatchObject({ bronzeId: "l4-s2-b1" });
  });

  it("resumes the gated Level 4 door when that was the last step, still without skipping the stop", () => {
    const progress: VentureTestProgress = {
      completedTaskIds: readyForTellPeople(),
      resume: { bronzeId: PARENT_APPROVAL_GATED_BRONZE_ID, taskIndex: 0 },
    };
    const target = resolveContinueResume({ progress, floors: dog.floors, onboardingSeen: true });
    expect(target).toMatchObject({ bronzeId: PARENT_APPROVAL_GATED_BRONZE_ID, screen: "workbook" });
    expect(continueResumeHitsParentApprovalGate(target)).toBe(true);
  });
});

describe("resume cursor persistence", () => {
  it("round-trips through local progress JSON and packed task_state", () => {
    const progress: VentureTestProgress = {
      completedTaskIds: ["l1-s1-b1-t1"],
      resume: { bronzeId: "l1-s2-b1", taskIndex: 0, page: 3 },
    };
    expect(parseVentureTestProgress(JSON.stringify(progress)).resume).toEqual(progress.resume);
    const packed = taskStateForSave(progress);
    expect(parseVentureTestProgress(JSON.stringify({ completedTaskIds: progress.completedTaskIds, tasks: packed })).resume).toEqual(
      progress.resume,
    );
    expect(parseResumeCursor({ bronzeId: "nope!", taskIndex: 0 })).toBeUndefined();
  });
});
