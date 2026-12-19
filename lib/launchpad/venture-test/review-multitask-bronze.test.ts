import { describe, expect, it } from "vitest";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import {
  EMPTY_VENTURE_TEST_PROGRESS,
  advanceAfterTask,
  bronzeEntryTaskIndex,
  completeTask,
  type VentureTestProgress,
} from "@/lib/launchpad/venture-test/venture-test-progress";

// Handmade Jewelry Level 5 bronze 4 has two tasks: Summary of sales results, then See your profit.
const floors = launchpadTestVentureSeed("handmade-jewelry").floors;
const floor = floors.find((f) => f.level === 5)!;
const silver = floor.silvers.find((s) => s.id === "l5-s3")!;
const bronze = silver.bronzes.find((b) => b.id === "l5-s3-b4")!;

describe("reviewing a finished two-task bronze", () => {
  it("has Summary of sales results then See your profit", () => {
    expect(bronze.tasks.map((t) => t.id)).toEqual(["l5-s3-b4-t1", "l5-s3-b4-t2"]);
  });

  it("first pass: Continue on Summary of sales results opens See your profit", () => {
    const p = completeTask(EMPTY_VENTURE_TEST_PROGRESS, "l5-s3-b4-t1");
    expect(advanceAfterTask(p, floor, silver, bronze, 0)).toEqual({ kind: "task", taskIndex: 1 });
  });

  it("review: the door reopens Summary, and Continue still steps on to See your profit", () => {
    let p: VentureTestProgress = completeTask(EMPTY_VENTURE_TEST_PROGRESS, "l5-s3-b4-t1");
    p = completeTask(p, "l5-s3-b4-t2");
    expect(bronzeEntryTaskIndex(p, bronze)).toBe(0);
    expect(advanceAfterTask(p, floor, silver, bronze, 0)).toEqual({ kind: "task", taskIndex: 1 });
  });

  it("review: Continue on the last task still leaves the bronze", () => {
    let p: VentureTestProgress = completeTask(EMPTY_VENTURE_TEST_PROGRESS, "l5-s3-b4-t1");
    p = completeTask(p, "l5-s3-b4-t2");
    expect(advanceAfterTask(p, floor, silver, bronze, 1).kind).not.toBe("task");
  });
});
