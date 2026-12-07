import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { localPairSheetImagePath } from "@/lib/academy/illustrations/illustration-registry";
import { resolvePayloadLesson } from "@/lib/academy/lessons/payload/map-payload-lesson";
import { buildMasterPublishPayload } from "@/lib/academy/lessons/payload/master/publish-master";
import {
  ALL_COHORTS_WORKBOOK_PATH,
  MASTER_PAYLOAD_PLACEHOLDER_MEDIA_BASE,
  MASTER_WORKBOOK_PATH,
  readMasterWorkbookFile,
} from "@/lib/academy/lessons/payload/master/read-master";
import type { MasteryCohort } from "@/lib/dashboard/mastery-cohort";

const MEDIA = MASTER_PAYLOAD_PLACEHOLDER_MEDIA_BASE;
const COHORTS: readonly MasteryCohort[] = ["explorer", "pathfinder", "maverick"];
const SCREEN_COUNTS = [11, 9, 11, 9, 11, 9, 9, 21, 11];

const EXPLORER_TITLES = [
  "The First Saturday",
  "Who's Thirsty?",
  "Where Did It Go?",
  "Worth Two Dollars",
  "Mia Names Her Price",
  "What He Really Kept",
  "Look How Far",
  "Busy Saturday",
  "A Regular Order",
];

const PATHFINDER_TITLES = [
  "The First Week",
  "Who Needs a Walker?",
  "Where Did It Go?",
  "Worth Ten Dollars",
  "Senna Names His Price",
  "What She Really Kept",
  "Look How Far",
  "Busy Saturday",
  "A Regular Order",
];

function publicFileMissing(fileName: string): boolean {
  const local = localPairSheetImagePath(fileName);
  if (!local) return true;
  return !existsSync(path.join(process.cwd(), "public", local));
}

describe("Module 2 payload built from the all-cohorts workbook", () => {
  const module2 = readMasterWorkbookFile(ALL_COHORTS_WORKBOOK_PATH, {
    moduleNumber: 2,
    mediaBase: MEDIA,
  });

  it("builds nine lessons for each cohort and does not reject the workbook", () => {
    expect(module2.issues).toEqual([]);
    expect(module2.moduleNumber).toBe(2);
    expect(module2.mediaBase).toBe(MEDIA);
    for (const cohort of COHORTS) {
      expect(module2.byCohort[cohort]).toHaveLength(9);
      expect(module2.byCohort[cohort].map((lesson) => lesson.screens.length)).toEqual(SCREEN_COUNTS);
      for (const lesson of module2.byCohort[cohort]) {
        expect(lesson.moduleNumber).toBe(2);
        expect(lesson.moduleName).toBe("Start making money");
        expect(lesson.level).toBe(1);
        expect(lesson.skillId).toBe("");
      }
    }
    expect(module2.byCohort.explorer.map((lesson) => lesson.lessonTitle)).toEqual(EXPLORER_TITLES);
    expect(module2.byCohort.pathfinder.map((lesson) => lesson.lessonTitle)).toEqual(PATHFINDER_TITLES);
    expect(module2.byCohort.maverick.map((lesson) => lesson.lessonTitle)).toEqual([
      "", "", "", "", "", "", "", "", "",
    ]);
    expect(module2.byCohort.explorer[0]?.skillName).toBe("Create Value People Will Pay For");
    expect(module2.byCohort.explorer[1]?.skillName).toBe("Find & Close Simple Opportunities");
    expect(module2.byCohort.explorer[2]?.skillName).toBe("Track What You Earn and Spend");
    expect(module2.byCohort.explorer[4]?.characters.explorer).toBe("Mia");
    expect(module2.byCohort.pathfinder[4]?.characters.pathfinder).toBe("Senna");
    expect(module2.byCohort.explorer[0]?.screens[0]?.gameType).toBe("scenario-beat");
    expect(module2.byCohort.explorer[0]?.screens.at(-1)?.gameType).toBe("completion");
  });

  it("maps every screen except the two rank-order ORDER keys the template rejects", () => {
    const failures: string[] = [];
    for (const cohort of COHORTS) {
      for (const lesson of module2.byCohort[cohort]) {
        try {
          resolvePayloadLesson(lesson, cohort, lesson.lessonNumber);
        } catch (error) {
          failures.push(
            `${cohort} ${lesson.lessonNumber}: ${error instanceof Error ? error.message : "failed"}`,
          );
        }
      }
    }
    expect(failures).toEqual([
      "pathfinder 2: Screen 6 (rank-order) ORDER does not match its items (walk).",
      "maverick 3: Screen 6 (rank-order) ORDER does not match its items (gear).",
    ]);
    expect(module2.unmapped).toContainEqual({
      sheet: "M2 Pathfinder",
      row: 18,
      reason: "Screen 6 (rank-order) ORDER does not match its items (walk).",
    });
    expect(module2.unmapped).toContainEqual({
      sheet: "M2 Maverick",
      row: 29,
      reason: "Screen 6 (rank-order) ORDER does not match its items (gear).",
    });
  });

  it("lists Lesson Details gaps, blank images, and medal files the template cannot choose", () => {
    const details = module2.unmapped.filter((item) => item.sheet === "Lesson Details");
    expect(details).toHaveLength(27);
    expect(details.every((item) => item.row === 1 && item.reason.includes("Skill ID is blank."))).toBe(
      true,
    );
    expect(
      module2.unmapped.filter((item) => item.reason.startsWith("Image cell is blank")).map((item) => item.sheet),
    ).toEqual([
      ...Array.from({ length: 4 }, () => "M2 Explorer"),
      ...Array.from({ length: 101 }, () => "M2 Pathfinder"),
      ...Array.from({ length: 101 }, () => "M2 Maverick"),
    ]);
    expect(module2.unmapped.filter((item) => item.reason.includes("has no lesson title"))).toHaveLength(9);
    expect(module2.unmapped.filter((item) => item.reason.includes("Completion MEDAL"))).toHaveLength(16);
  });

  it("names the Explorer image files that are not in public/assets", () => {
    const names = new Set<string>();
    for (const objectPath of module2.media.images) {
      const base = objectPath.split("/").pop();
      if (base) names.add(base);
    }
    for (const lesson of module2.byCohort.explorer) {
      for (const screen of lesson.screens) {
        const image = screen.image.explorer.trim();
        if (image) names.add(image.split("/").pop() ?? image);
      }
    }
    const missing = [...names].filter(publicFileMissing).sort();
    expect(missing).toEqual([
      "beat-ex-m2-l6-r1.webp",
      "beat-ex-m2-l7-r1.webp",
      "beat-ex-m2-l9-r1.webp",
      "explorer-m2-l1-opener-sketch-r5.png",
      "explorer-m2-l1-scene-sketch-r7.png",
      "explorer-m2-l2-scene-sketch-r7.png",
      "explorer-m2-l3-scene-sketch-r7.png",
      "explorer-m2-l4-scene-sketch-r8.png",
      "explorer-m2-l5-scene-sketch-r6.png",
    ]);
  });

  it("matches the committed payload file", () => {
    const payload = buildMasterPublishPayload(module2);
    const committed = JSON.parse(
      readFileSync(path.join(process.cwd(), "payload-exports/module-2-payload.json"), "utf8"),
    );
    expect(committed).toEqual(payload);
    expect(Object.keys(committed).sort()).toEqual([
      "explorer",
      "maverick",
      "media",
      "mediaBase",
      "moduleNumber",
      "pathfinder",
      "schemaVersion",
    ]);
  });
});

describe("Module 1 from the all-cohorts workbook", () => {
  const current = readMasterWorkbookFile(MASTER_WORKBOOK_PATH, { moduleNumber: 1, mediaBase: MEDIA });
  const next = readMasterWorkbookFile(ALL_COHORTS_WORKBOOK_PATH, { moduleNumber: 1, mediaBase: MEDIA });

  it("keeps the current Module 1 source free of unmapped cells", () => {
    expect(current.issues).toEqual([]);
    expect(current.unmapped).toEqual([]);
    expect(current.byCohort.explorer[0]?.lessonTitle).toBe("The spending spree");
  });

  it("differs from the current source in three authored cells", () => {
    expect(next.issues).toEqual([]);
    expect(JSON.stringify(next.byCohort.explorer)).toBe(JSON.stringify(current.byCohort.explorer));

    const currentText = JSON.stringify(current.byCohort);
    const nextText = JSON.stringify(next.byCohort);
    expect(currentText).toContain("pf-m1-03-l1r11-holly-dog-sketch-r3.webp");
    expect(nextText).toContain("pf-m1-03-l1r11-holly-dog-sketch-r4.webp");
    expect(nextText).not.toContain("holly-dog-sketch-r3");
    expect(currentText).toContain("The power bank he promised Max");
    expect(nextText).toContain("The power bank he promised Aiden");
    expect(currentText).toContain("His parents say they'll help, but Senna has to pay for part of it himself.");
    expect(nextText).toContain("It's his goal, so Senna will pay for all of it himself.");

    const normalized = nextText
      .replaceAll("pf-m1-03-l1r11-holly-dog-sketch-r4.webp", "pf-m1-03-l1r11-holly-dog-sketch-r3.webp")
      .replaceAll("The power bank he promised Aiden", "The power bank he promised Max")
      .replaceAll(
        "It's his goal, so Senna will pay for all of it himself.",
        "His parents say they'll help, but Senna has to pay for part of it himself.",
      );
    expect(normalized).toBe(currentText);
    expect(current.media.audio).toEqual(next.media.audio);
    expect(current.media.images.filter((name) => !next.media.images.includes(name))).toEqual([
      "images/pf-m1-03-l1r11-holly-dog-sketch-r3.webp",
    ]);
    expect(next.media.images.filter((name) => !current.media.images.includes(name))).toEqual([
      "images/pf-m1-03-l1r11-holly-dog-sketch-r4.webp",
    ]);
  });
});
