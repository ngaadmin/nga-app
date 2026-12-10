import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import {
  applyCashUpdate,
  composeCashUpdates,
  parseCashUpdate,
  type CashUpdate,
} from "@/lib/academy/lessons/payload/cash-placeholder";
import { resolvePayloadLesson } from "@/lib/academy/lessons/payload/map-payload-lesson";
import { MASTER_WORKBOOK_PATH, readMasterModule } from "@/lib/academy/lessons/payload/master/read-master";
import type { LessonPayload, PayloadScreenRow } from "@/lib/academy/lessons/payload/types";
import type { ScreenConfig } from "@/lib/academy/lessons/types";

vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test-project.supabase.co");

function row(screenLabel: string, gameType: string, text: string, settings: string): PayloadScreenRow {
  const copy = (value: string) => ({ explorer: value, pathfinder: value, maverick: value });
  return {
    screenNumber: Number.parseInt(screenLabel, 10) || 0,
    screenLabel,
    gameType,
    text: copy(text),
    image: copy(""),
    settings: copy(settings),
    error: copy(""),
  } as PayloadScreenRow;
}

function lesson(screens: PayloadScreenRow[]): LessonPayload {
  return {
    moduleNumber: 1,
    lessonNumber: 8,
    lessonTitle: "Making choices",
    moduleName: "Control Your Spending",
    level: 1,
    characters: { explorer: "Lars", pathfinder: "Lars", maverick: "Lars", support: "" },
    skillName: "",
    skillId: "",
    screens,
  } as LessonPayload;
}

type AnyScreen = ScreenConfig & {
  options?: { label?: string; cashUpdate?: CashUpdate; goToIndex?: number }[];
  continueToIndex?: number;
  continueCashUpdate?: CashUpdate;
  entryCashUpdate?: CashUpdate;
  sourceLabel?: string;
};

describe("cash instructions", () => {
  it("reads the existing forms the same way", () => {
    expect(parseCashUpdate("Buy it → SET cash=4 → GO Screen 1-buy")).toEqual({ op: "set", amount: 4 });
    expect(parseCashUpdate("Pay → SET cash=cash-5 → GO Screen 2")).toEqual({ op: "adjust", delta: -5 });
    expect(parseCashUpdate("SET cash=cash+3")).toEqual({ op: "adjust", delta: 3 });
    expect(parseCashUpdate("Skip the arcade → GO Screen 2-kept")).toBeUndefined();
  });

  it("reads spaces and a dollar sign", () => {
    expect(parseCashUpdate("SET cash = $9")).toEqual({ op: "set", amount: 9 });
    expect(parseCashUpdate("CONTINUE → SET cash = $4 → GO Screen 6")).toEqual({ op: "set", amount: 4 });
    expect(parseCashUpdate("SET cash = cash - $16")).toEqual({ op: "adjust", delta: -16 });
  });

  it("applies several instructions in order as one update", () => {
    const chained = parseCashUpdate("CONTINUE → SET cash=5 → SET cash=cash-5 → GO Screen 7");
    expect(chained).toEqual({ op: "set", amount: 0 });
    expect(applyCashUpdate(4, chained!)).toBe(0);
    expect(composeCashUpdates({ op: "adjust", delta: -2 }, { op: "adjust", delta: 5 })).toEqual({ op: "adjust", delta: 3 });
    expect(composeCashUpdates({ op: "adjust", delta: -2 }, { op: "set", amount: 7 })).toEqual({ op: "set", amount: 7 });
  });
});

describe("branching templates", () => {
  const screens = [
    row("1", "spotlight-rounds", "Ava goes to the skate park.", "No choices (directed)\nCONTINUE → GO Screen 2"),
    row(
      "2",
      "spotlight-rounds",
      "Mom gives Lars $9. What do you want Lars to do?",
      "ENTRY: SET cash = $9\nCHOICE A: 🧴 Buy the water bottle ($5) → SET cash=cash-5 → GO Screen 2-buy\nCHOICE B: ✋ Not now → GO Screen 2-redirect",
    ),
    row("2-redirect", "binary-choice", "He goes back for it.", "CONTINUE → SET cash=cash-5 → GO Screen 2-buy"),
    row("2-buy", "binary-choice", "He has {cash} left.", "CONTINUE → SET cash = $4 → GO Screen 3"),
    row(
      "3",
      "spotlight-rounds",
      "Lars has {cash}. What do you want Lars to do?",
      "DOOR 1: 🧹 Do an extra chore → GO Screen 3-chore\nDOOR 2: 🧩 Suggest board games → GO Screen 4\nDOOR 3: 🚶 Miss out this time → GO Screen 4",
    ),
    row("3-chore", "binary-choice", "He earns $1.", "CONTINUE → SET cash=5 → SET cash=cash-5 → GO Screen 4"),
    row("4", "binary-choice", "He has {cash} left.", "CONTINUE → GO Screen 5"),
    row("5", "completion", "", "MEDAL: none"),
  ];
  const resolved = resolvePayloadLesson(lesson(screens), "explorer", 8).screens as AnyScreen[];
  const byLabel = (label: string) => resolved.find((screen) => screen.sourceLabel === label)!;
  const indexOf = (label: string) => resolved.findIndex((screen) => screen.sourceLabel === label);

  it("plays a directed spotlight with no choices as a continue card", () => {
    const directed = byLabel("1");
    expect(directed.type).toBe("binary-choice");
    expect(directed.options).toEqual([]);
    expect(directed.continueToIndex).toBe(indexOf("2"));
    expect("prompt" in directed && directed.prompt).toBe("Ava goes to the skate park.");
  });

  it("sets cash when a screen opens", () => {
    expect(byLabel("2").entryCashUpdate).toEqual({ op: "set", amount: 9 });
    expect(byLabel("2").type).toBe("spotlight-rounds");
    expect(byLabel("2").options?.map((option) => option.label)).toEqual(["Buy the water bottle ($5)", "Not now"]);
  });

  it("changes cash on Continue and still follows GO", () => {
    expect(byLabel("2-redirect")).toMatchObject({
      continueCashUpdate: { op: "adjust", delta: -5 },
      continueToIndex: indexOf("2-buy"),
    });
    expect(byLabel("2-buy")).toMatchObject({
      continueCashUpdate: { op: "set", amount: 4 },
      continueToIndex: indexOf("3"),
    });
    expect(byLabel("3-chore")).toMatchObject({
      continueCashUpdate: { op: "set", amount: 0 },
      continueToIndex: indexOf("4"),
    });
    expect(byLabel("4").continueCashUpdate).toBeUndefined();
  });

  it("offers three numbered doors as three paths", () => {
    const doors = byLabel("3");
    expect(doors.type).toBe("spotlight-rounds");
    expect(doors.options?.map((option) => [option.label, option.goToIndex])).toEqual([
      ["Do an extra chore", indexOf("3-chore")],
      ["Suggest board games", indexOf("4")],
      ["Miss out this time", indexOf("4")],
    ]);
  });

  it("still refuses a spotlight with one choice or no continue", () => {
    expect(() =>
      resolvePayloadLesson(lesson([row("1", "spotlight-rounds", "Pick", "CHOICE A: Only one"), screens[7]!]), "explorer", 8),
    ).toThrow(/has no choices of its own/);
    expect(() =>
      resolvePayloadLesson(lesson([row("1", "spotlight-rounds", "Pick", "No choices (directed)"), screens[7]!]), "explorer", 8),
    ).toThrow(/has no choices of its own/);
  });
});

/** Walk Lesson 8 of the committed workbook the way the player applies cash. */
function walk(screens: AnyScreen[], picks: Record<string, number>): { cash: number | null; seen: string[] } {
  let cash: number | null = null;
  const seen: string[] = [];
  let index = 0;
  for (let step = 0; step < 60 && index < screens.length; step += 1) {
    const screen = screens[index]!;
    seen.push(screen.sourceLabel ?? screen.type);
    if (screen.entryCashUpdate) cash = applyCashUpdate(cash, screen.entryCashUpdate);
    if (screen.type === "completion") break;
    const pick = picks[screen.sourceLabel ?? ""];
    if (pick !== undefined && screen.options?.[pick]) {
      const option = screen.options[pick]!;
      if (option.cashUpdate) cash = applyCashUpdate(cash, option.cashUpdate);
      index = option.goToIndex ?? index + 1;
      continue;
    }
    if (screen.continueCashUpdate) cash = applyCashUpdate(cash, screen.continueCashUpdate);
    index = typeof screen.continueToIndex === "number" ? screen.continueToIndex : index + 1;
  }
  return { cash, seen };
}

describe("Module 1 Lesson 8 branching, as written in the workbook", () => {
  const master = readMasterModule(readFileSync(MASTER_WORKBOOK_PATH));
  const cases = [
    { cohort: "explorer", start: 9, afterBottle: 4 },
    { cohort: "pathfinder", start: 16, afterBottle: 8 },
    { cohort: "maverick", start: 32, afterBottle: 16 },
  ] as const;

  for (const { cohort, start, afterBottle } of cases) {
    const payload = master.byCohort[cohort].find((item) => item.lessonNumber === 8)!;
    const screens = resolvePayloadLesson(payload, cohort, 8).screens as AnyScreen[];
    const at = (label: string) => screens.find((screen) => screen.sourceLabel === label)!;

    it(`${cohort}: resolves every branching screen`, () => {
      expect(at("3").type).toBe("binary-choice");
      expect(at("5").entryCashUpdate).toEqual({ op: "set", amount: start });
      expect(at("6").options).toHaveLength(3);
      expect(at("6-chore").continueCashUpdate).toEqual({ op: "set", amount: 0 });
    });

    it(`${cohort}: buying the bottle, then the extra chore, ends on $0 at bowling`, () => {
      const result = walk(screens, { "1": 1, "2": 1, "5": 0, "6": 0 });
      expect(result.seen).toEqual(expect.arrayContaining(["3", "5", "5-buy", "6", "6-chore", "7", "8"]));
      expect(result.cash).toBe(0);
    });

    it(`${cohort}: "Not now" still buys the bottle, then board games keep the rest`, () => {
      const result = walk(screens, { "1": 0, "2": 0, "5": 1, "6": 1 });
      expect(result.seen).toEqual(expect.arrayContaining(["5", "5-redirect", "5-buy", "6", "7-games", "8"]));
      expect(result.seen).not.toContain("6-chore");
      expect(result.cash).toBe(afterBottle);
    });

    it(`${cohort}: missing out keeps the cash left after the bottle`, () => {
      const result = walk(screens, { "1": 1, "2": 0, "5": 0, "6": 2 });
      expect(result.seen).toEqual(expect.arrayContaining(["6", "7-skip", "8"]));
      expect(result.cash).toBe(afterBottle);
    });
  }
});
