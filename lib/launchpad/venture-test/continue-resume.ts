/**
 * Home Continue deep-link: land on the last bronze step, or the next
 * incomplete bronze when that step is already done. Uses existing progress
 * fields (completed tasks, open drafts, resume cursor) so learner saves need
 * no new database column.
 */
import type { LaunchpadFloor } from "@/lib/launchpad/content/types";
import { PARENT_APPROVAL_GATED_BRONZE_ID } from "@/lib/launchpad/parent-approval/config";
import {
  bronzeEntryTaskIndex,
  bronzeStates,
  currentLevel,
  draftPageOf,
  floorState,
  isBronzeDone,
  isBuildingDone,
  isFloorDone,
  isTaskDone,
  isTaskOpen,
  pricingBronzeStates,
  silverStates,
  type LaunchpadResumeCursor,
  type VentureTestProgress,
} from "@/lib/launchpad/venture-test/venture-test-progress";

/** Reserved task_state key. Existing learner rows already store task_state JSON. */
export const RESUME_TASK_STATE_KEY = "__resume";

export type ContinueResumeTarget =
  | { screen: "onboarding" }
  | { screen: "building" }
  | {
      screen: "workbook";
      level: number;
      silverId: string;
      bronzeId: string;
      index: number;
      page?: number;
    };

export type ContinueResumeInput = {
  progress: VentureTestProgress;
  floors: readonly LaunchpadFloor[];
  onboardingSeen: boolean;
};

const BRONZE_ID_RE = /^[a-z0-9][a-z0-9-]{0,95}$/;

export function parseResumeCursor(raw: unknown): LaunchpadResumeCursor | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const value = raw as { bronzeId?: unknown; taskIndex?: unknown; page?: unknown };
  if (typeof value.bronzeId !== "string" || !BRONZE_ID_RE.test(value.bronzeId)) return undefined;
  if (typeof value.taskIndex !== "number" || !Number.isInteger(value.taskIndex) || value.taskIndex < 0) return undefined;
  const page =
    typeof value.page === "number" && Number.isInteger(value.page) && value.page > 0 ? value.page : undefined;
  return { bronzeId: value.bronzeId, taskIndex: value.taskIndex, ...(page ? { page } : {}) };
}

export function resumeCursorsEqual(left: LaunchpadResumeCursor | undefined, right: LaunchpadResumeCursor | undefined): boolean {
  if (!left && !right) return true;
  if (!left || !right) return false;
  return left.bronzeId === right.bronzeId && left.taskIndex === right.taskIndex && (left.page ?? 0) === (right.page ?? 0);
}

/** Pack the resume cursor into the existing task_state JSON blob. */
export function taskStateForSave(progress: VentureTestProgress): Record<string, unknown> {
  const tasks: Record<string, unknown> = { ...(progress.tasks ?? {}) };
  if (progress.resume) tasks[RESUME_TASK_STATE_KEY] = progress.resume;
  return tasks;
}

type BronzeLocation = {
  floor: LaunchpadFloor;
  silver: LaunchpadFloor["silvers"][number];
  bronze: LaunchpadFloor["silvers"][number]["bronzes"][number];
};

function locateBronze(floors: readonly LaunchpadFloor[], bronzeId: string): BronzeLocation | null {
  for (const floor of floors) {
    for (const silver of floor.silvers) {
      for (const bronze of silver.bronzes) {
        if (bronze.id === bronzeId) return { floor, silver, bronze };
      }
    }
  }
  return null;
}

function bronzeIsReachable(progress: VentureTestProgress, floors: readonly LaunchpadFloor[], where: BronzeLocation): boolean {
  if (where.bronze.placeholder) return false;
  if (floorState(progress, floors, where.floor.level) === "locked") return false;
  const silverIndex = where.floor.silvers.findIndex((silver) => silver.id === where.silver.id);
  if (silverIndex < 0) return false;
  if (silverStates(progress, floors, where.floor)[silverIndex] === "locked") return false;
  const pricing = where.silver.title === "Pricing";
  const open = silverStates(progress, floors, where.floor)[silverIndex] !== "locked";
  const states = pricing
    ? pricingBronzeStates(progress, where.silver, open)
    : bronzeStates(progress, where.silver, open);
  const bronzeIndex = where.silver.bronzes.findIndex((bronze) => bronze.id === where.bronze.id);
  const state = states[bronzeIndex];
  return state === "current" || state === "done";
}

function workbookTarget(
  progress: VentureTestProgress,
  where: BronzeLocation,
  index: number,
  page?: number,
): ContinueResumeTarget {
  const task = where.bronze.tasks[index];
  const draftPage = task && isTaskOpen(progress, task.id) ? draftPageOf(progress, task.id) : 0;
  const resolvedPage = page && page > 0 ? page : draftPage > 0 ? draftPage : undefined;
  return {
    screen: "workbook",
    level: where.floor.level,
    silverId: where.silver.id,
    bronzeId: where.bronze.id,
    index,
    ...(resolvedPage ? { page: resolvedPage } : {}),
  };
}

/** First unfinished bronze on the current floor, skipping placeholders and locked doors. */
export function nextIncompleteBronzeTarget(
  progress: VentureTestProgress,
  floors: readonly LaunchpadFloor[],
): ContinueResumeTarget | null {
  if (!floors.length || isBuildingDone(progress, floors)) return null;
  const level = currentLevel(progress, floors);
  const floor = floors.find((item) => item.level === level);
  if (!floor || isFloorDone(progress, floor)) return null;
  const plaques = silverStates(progress, floors, floor);
  for (const [silverIndex, silver] of floor.silvers.entries()) {
    if (plaques[silverIndex] === "locked" || plaques[silverIndex] === "done") continue;
    const pricing = silver.title === "Pricing";
    const doors = pricing ? pricingBronzeStates(progress, silver, true) : bronzeStates(progress, silver, true);
    for (const [bronzeIndex, bronze] of silver.bronzes.entries()) {
      if (bronze.placeholder) continue;
      if (doors[bronzeIndex] !== "current") continue;
      if (isBronzeDone(progress, bronze)) continue;
      const index = bronzeEntryTaskIndex(progress, bronze);
      return workbookTarget(progress, { floor, silver, bronze }, index);
    }
  }
  return null;
}

function resumeWorkbookTarget(
  progress: VentureTestProgress,
  floors: readonly LaunchpadFloor[],
  cursor: LaunchpadResumeCursor,
): ContinueResumeTarget | null {
  const where = locateBronze(floors, cursor.bronzeId);
  if (!where || !bronzeIsReachable(progress, floors, where)) return null;
  if (isBronzeDone(progress, where.bronze)) return null;
  const index = Math.min(cursor.taskIndex, Math.max(0, where.bronze.tasks.length - 1));
  const task = where.bronze.tasks[index];
  if (!task) return null;
  if (isTaskDone(progress, task.id)) {
    const nextOpen = where.bronze.tasks.findIndex((item) => !isTaskDone(progress, item.id));
    if (nextOpen === -1) return null;
    return workbookTarget(progress, where, nextOpen);
  }
  return workbookTarget(progress, where, index, cursor.page);
}

/**
 * Where home Continue should land.
 * Fresh kits fall back to onboarding or the building. Completed kits fall
 * back to the building. The Level 4 parent-approval door is never skipped:
 * if that bronze is current, Continue opens it so the existing stop can run.
 */
export function resolveContinueResume(input: ContinueResumeInput): ContinueResumeTarget {
  const { progress, floors, onboardingSeen } = input;
  if (progress.complete === true || isBuildingDone(progress, floors)) return { screen: "building" };
  if (!onboardingSeen && progress.completedTaskIds.length === 0 && !progress.resume) return { screen: "onboarding" };
  // Intro seen, but no bronze opened and no task finished: stay on the building.
  if (progress.completedTaskIds.length === 0 && !progress.resume) return { screen: "building" };

  const fromResume = progress.resume ? resumeWorkbookTarget(progress, floors, progress.resume) : null;
  if (fromResume) return fromResume;

  const next = nextIncompleteBronzeTarget(progress, floors);
  if (next) return next;

  if (!onboardingSeen && progress.completedTaskIds.length === 0) return { screen: "onboarding" };
  return { screen: "building" };
}

/** True when Continue would open the Level 4 parent-approval door. */
export function continueResumeHitsParentApprovalGate(target: ContinueResumeTarget): boolean {
  return target.screen === "workbook" && target.bronzeId === PARENT_APPROVAL_GATED_BRONZE_ID;
}
