import { describe, expect, it } from "vitest";

import { resolvePayloadLesson } from "@/lib/academy/lessons/payload/map-payload-lesson";
import type { LessonPayload, PayloadScreenRow } from "@/lib/academy/lessons/payload/types";
import type { MasteryCohort } from "@/lib/dashboard/mastery-cohort";

const COHORTS: readonly MasteryCohort[] = ["explorer", "pathfinder", "maverick"];

/** Lesson 8 screen 3 from test draft 06bbf6f9-ea6f-4c20-8ae3-0a87eac53b5b. */
const DIRECTED: Record<
  MasteryCohort,
  { text: string; image: string; audio: string; durationMs: number }
> = {
  explorer: {
    text: "Meanwhile, across town, Ava has $10. Her friends invite her to a skate park session that costs $5.\nLet's watch what Ava does.",
    image: "lars-mia-chatting.webp",
    audio:
      "https://gullnudronyguhkwppta.supabase.co/storage/v1/object/public/academy-media/audio/m1-v3/explorer/explorer-m1-l8-s3-34eb4f20-v3.mp3",
    durationMs: 9482,
  },
  pathfinder: {
    text: "Meanwhile, across town, Senna has $20. His friends invite him to a climbing gym session that costs $10.\nLet's watch what Senna does.",
    image: "holly-senna-chatting-r1-512.webp",
    audio:
      "https://gullnudronyguhkwppta.supabase.co/storage/v1/object/public/academy-media/audio/m1-v3/pathfinder/pathfinder-m1-l8-s3-21600420-v3.mp3",
    durationMs: 9848,
  },
  maverick: {
    text: "Meanwhile, across town, Saskia has $40. Her friends invite her to an escape room that costs $20.\nLet's watch what Saskia does.",
    image: "saskia-thinking-r1-512.webp",
    audio:
      "https://gullnudronyguhkwppta.supabase.co/storage/v1/object/public/academy-media/audio/m1-v3/maverick/maverick-m1-l8-s3-aafe6d3e-v3.mp3",
    durationMs: 9848,
  },
};

function copy(value: string) {
  return { explorer: value, pathfinder: value, maverick: value };
}

function directedSettings(cohort: MasteryCohort): string {
  const clip = DIRECTED[cohort];
  return `AUDIO: ${clip.audio}\nAUDIO_MS: ${clip.durationMs}\nNo choices (directed)\nCONTINUE → GO Screen 4`;
}

function lesson8Directed(): LessonPayload {
  const screen3: PayloadScreenRow = {
    screenNumber: 3,
    screenLabel: "3",
    gameType: "spotlight-rounds",
    text: {
      explorer: DIRECTED.explorer.text,
      pathfinder: DIRECTED.pathfinder.text,
      maverick: DIRECTED.maverick.text,
    },
    image: {
      explorer: DIRECTED.explorer.image,
      pathfinder: DIRECTED.pathfinder.image,
      maverick: DIRECTED.maverick.image,
    },
    settings: {
      explorer: directedSettings("explorer"),
      pathfinder: directedSettings("pathfinder"),
      maverick: directedSettings("maverick"),
    },
    error: copy(""),
  };
  const screen4: PayloadScreenRow = {
    screenNumber: 4,
    screenLabel: "4",
    gameType: "binary-choice",
    text: copy("Ava has $5 left after a fun afternoon at the skate park."),
    image: copy("lars-mia-sidebyside.webp"),
    settings: copy("CONTINUE → GO Screen 5"),
    error: copy(""),
  };
  const screen5: PayloadScreenRow = {
    screenNumber: 5,
    screenLabel: "5",
    gameType: "spotlight-rounds",
    text: copy("It's a brand new day!"),
    image: copy(""),
    settings: copy(
      "ENTRY: SET cash = $9\nCHOICE A: Buy the water bottle ($5) → SET cash=cash-5 → GO Screen 5-buy\nCHOICE B: Not now → GO Screen 5-redirect",
    ),
    error: copy(""),
  };
  const redirect: PayloadScreenRow = {
    screenNumber: 5,
    screenLabel: "5-redirect",
    gameType: "binary-choice",
    text: copy("The bottle can wait."),
    image: copy(""),
    settings: copy("CONTINUE → SET cash=cash-5 → GO Screen 5-buy"),
    error: copy(""),
  };
  const buy: PayloadScreenRow = {
    screenNumber: 5,
    screenLabel: "5-buy",
    gameType: "binary-choice",
    text: copy("Lars buys the water bottle."),
    image: copy(""),
    settings: copy("CONTINUE → SET cash = $4 → GO Screen 6"),
    error: copy(""),
  };
  const doors: PayloadScreenRow = {
    screenNumber: 6,
    screenLabel: "6",
    gameType: "spotlight-rounds",
    text: copy("Lars has some money. What do you want Lars to do?"),
    image: copy(""),
    settings: copy(
      "DOOR 1: Do an extra chore → GO Screen 6-chore\nDOOR 2: Suggest a free board games night → GO Screen 7\nDOOR 3: Miss out this time → GO Screen 7",
    ),
    error: copy(""),
  };
  const chore: PayloadScreenRow = {
    screenNumber: 6,
    screenLabel: "6-chore",
    gameType: "binary-choice",
    text: copy("Lars earns the difference."),
    image: copy(""),
    settings: copy("CONTINUE → SET cash=5 → SET cash=cash-5 → GO Screen 7"),
    error: copy(""),
  };
  const done: PayloadScreenRow = {
    screenNumber: 7,
    screenLabel: "7",
    gameType: "binary-choice",
    text: copy("The day is done."),
    image: copy(""),
    settings: copy("CONTINUE → GO Screen 8"),
    error: copy(""),
  };
  const completion: PayloadScreenRow = {
    screenNumber: 8,
    screenLabel: "8",
    gameType: "completion",
    text: copy(""),
    image: copy(""),
    settings: copy("MEDAL: none"),
    error: copy(""),
  };
  return {
    moduleNumber: 1,
    lessonNumber: 8,
    lessonTitle: "Making choices",
    moduleName: "Control Your Spending",
    level: 1,
    characters: {
      explorer: "Lars",
      pathfinder: "Holly",
      maverick: "Senna",
      support: "Mason",
    },
    skillName: "",
    skillId: "",
    screens: [screen3, screen4, screen5, redirect, buy, doors, chore, done, completion],
  };
}

describe("Lesson 8 directed spotlight from draft 06bbf6f9", () => {
  it.each(COHORTS)("maps %s screen 3 as a continue-only card", (cohort) => {
    const screens = resolvePayloadLesson(lesson8Directed(), cohort, 8).screens;
    const directed = screens.find((screen) => screen.sourceLabel === "3");
    const next = screens.findIndex((screen) => screen.sourceLabel === "4");
    expect(directed?.type).toBe("binary-choice");
    if (directed?.type !== "binary-choice") return;
    expect(directed.options).toEqual([]);
    expect(directed.continueToLabel).toBe("4");
    expect(directed.continueToIndex).toBe(next);
    expect(directed.continueCashUpdate).toBeUndefined();
    expect(directed.prompt).toBe(DIRECTED[cohort].text);
    // Interaction-screen audio mapping is not on the live beta, and this
    // hotfix does not add it. AUDIO lines in the payload must not stop the
    // directed screen from becoming a continue-only card.
    expect("audio" in directed ? directed.audio : undefined).toBeUndefined();
  });

  it("keeps cash steps on the later Lesson 8 continue cards and door choices", () => {
    const screens = resolvePayloadLesson(lesson8Directed(), "explorer", 8).screens;
    const byLabel = (label: string) => screens.find((screen) => screen.sourceLabel === label);
    expect(byLabel("5")?.entryCashUpdate).toEqual({ op: "set", amount: 9 });
    expect(byLabel("5-redirect")).toMatchObject({
      continueToLabel: "5-buy",
      continueCashUpdate: { op: "adjust", delta: -5 },
    });
    expect(byLabel("5-buy")).toMatchObject({
      continueToLabel: "6",
      continueCashUpdate: { op: "set", amount: 4 },
    });
    const doorScreen = byLabel("6");
    expect(doorScreen?.type).toBe("spotlight-rounds");
    if (doorScreen?.type === "spotlight-rounds") {
      expect(doorScreen.options?.map((option) => option.label)).toEqual([
        "Do an extra chore",
        "Suggest a free board games night",
        "Miss out this time",
      ]);
    }
    expect(byLabel("6-chore")).toMatchObject({
      continueToLabel: "7",
      continueCashUpdate: { op: "set", amount: 0 },
    });
  });

  it("still refuses a spotlight with one choice or no continue", () => {
    const broken = lesson8Directed();
    broken.screens[0] = {
      ...broken.screens[0]!,
      settings: copy("CHOICE A: Only one"),
    };
    expect(() => resolvePayloadLesson(broken, "explorer", 8)).toThrow(/has no choices of its own/);
    broken.screens[0] = {
      ...broken.screens[0]!,
      settings: copy("No choices (directed)"),
    };
    expect(() => resolvePayloadLesson(broken, "explorer", 8)).toThrow(/has no choices of its own/);
  });
});
