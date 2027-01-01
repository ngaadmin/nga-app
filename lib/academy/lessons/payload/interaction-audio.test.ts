import { describe, expect, it } from "vitest";

import { loadExplorerM1Payload } from "@/lib/academy/lessons/payload/explorer-m1/load-explorer-m1-payload";
import { mapPayloadScreen, resolvePayloadLesson } from "@/lib/academy/lessons/payload/map-payload-lesson";
import type { PayloadScreenRow } from "@/lib/academy/lessons/payload/types";
import { explorerM1L1VoiceoverTrialPayload } from "@/lib/academy/lessons/payload/test-only/explorer-m1-l1-voiceover-trial";
import { resolvePayloadLesson as resolve } from "@/lib/academy/lessons/payload/map-payload-lesson";

const INTERACTION_TYPES = [
  "binary-choice",
  "multiple-choice",
  "spotlight-rounds",
  "rank-order",
  "word-drop",
  "bucket-sort",
  "drag-to-target",
  "true-false",
  "savings-goal",
  "link-match",
  "hold-to-fill",
  "allocation-slider",
] as const;

function copy(value: string) {
  return { explorer: value, pathfinder: value, maverick: value };
}

function row(gameType: string, settings: string, text = "Play this screen."): PayloadScreenRow {
  return {
    screenNumber: 1,
    screenLabel: "1",
    gameType,
    text: copy(text),
    image: copy(""),
    settings: copy(settings),
    error: copy(""),
  };
}

const SETTINGS: Record<(typeof INTERACTION_TYPES)[number], { settings: string; text: string }> = {
  "binary-choice": {
    settings: "CHOICE A: Yes\nCHOICE B: No\nCORRECT: A",
    text: "Pick one.",
  },
  "multiple-choice": {
    settings: "CHOICE A: $13\nCHOICE B: $15\nCHOICE C: $17\nCORRECT: B",
    text: "How much is that?",
  },
  "spotlight-rounds": {
    settings: "ROUNDS:\nA: Deal ends tonight | B: School money | CORRECT: A",
    text: "Quick round.",
  },
  "rank-order": {
    settings:
      "ITEMS: Notice the urge.\nITEMS: Give yourself time.\nORDER: notice, time",
    text: "Put them in order.",
  },
  "word-drop": {
    settings: "OPTIONS: spent | saved\nCORRECT: spent",
    text: "Buying without thinking is ______.",
  },
  "bucket-sort": {
    settings: "ITEMS:\nSHORT: Pizza\nLONG: Controller",
    text: "Sort these.",
  },
  "drag-to-target": {
    settings: "SOURCE: Coin\nTARGET: Jar",
    text: "Drag the coin.",
  },
  "true-false": {
    settings: "CORRECT: TRUE",
    text: "Saving comes first.",
  },
  "savings-goal": {
    settings: "TARGET: 10\nLABEL: Savings\nITEMS: Comic ($6) Chips ($4)",
    text: "Save the money.",
  },
  "link-match": {
    settings: "PAIRS:\nNeed = Must have",
    text: "Match the pairs.",
  },
  "hold-to-fill": {
    settings: "HOLD: Hold\nFROZEN: Frozen\nSUCCESS: Done",
    text: "Hold to freeze.",
  },
  "allocation-slider": {
    settings: "TOTAL: 10\nTARGET: 4\nITEM: Save",
    text: "Split the money.",
  },
};

describe("interaction screen audio mapping", () => {
  it.each(INTERACTION_TYPES)("carries AUDIO and AUDIO_MS for %s", (gameType) => {
    const spec = SETTINGS[gameType];
    const screen = mapPayloadScreen(
      row(
        gameType,
        `${spec.settings}\nAUDIO: /academy-audio/test-only/clip.mp3\nAUDIO_MS: 3600`,
        spec.text,
      ),
      "explorer",
      { lessonNumber: 1 },
    );
    expect(screen.type).toBe(gameType);
    expect(screen.audio).toEqual({
      src: "/academy-audio/test-only/clip.mp3",
      durationMs: 3600,
    });
    expect("credit" in screen ? screen.credit : undefined).toBeUndefined();
  });

  it("leaves interaction screens without AUDIO unchanged", () => {
    const screen = mapPayloadScreen(
      row("word-drop", "OPTIONS: spent | saved\nCORRECT: spent", "Buying is ______."),
      "explorer",
    );
    expect(screen.type).toBe("word-drop");
    expect(screen.audio).toBeUndefined();
  });

  it("still maps scenario-beat AUDIO the same way", () => {
    const screen = mapPayloadScreen(
      row(
        "scenario-beat",
        "ID: explorer-m1-l1-beat1\nAUDIO: /academy-audio/explorer-m1/beat.mp3\nAUDIO_MS: 1200\nCREDIT: Voice created with Grok",
        "Lars stopped.",
      ),
      "explorer",
    );
    expect(screen.type).toBe("narrative-bonus");
    if (screen.type !== "narrative-bonus") return;
    expect(screen.audio).toEqual({
      src: "/academy-audio/explorer-m1/beat.mp3",
      durationMs: 1200,
    });
    expect(screen.credit).toBe("Voice created with Grok");
  });

  it("keeps existing Explorer Module 1 beat audio and adds none to games", () => {
    const payload = loadExplorerM1Payload(1);
    if (!payload) throw new Error("missing lesson 1");
    const screens = resolvePayloadLesson(payload, "explorer", 1).screens;
    const beat = screens.find((screen) => screen.id === "explorer-m1-intro-beat1");
    expect(beat?.type).toBe("narrative-bonus");
    if (beat?.type !== "narrative-bonus") return;
    expect(beat.audio?.src).toContain("explorer-m1-intro-beat1");
    expect(beat.credit).toBe("Voice created with Grok");
    for (const screen of screens) {
      if (screen.type === "narrative-bonus") continue;
      expect(screen.audio).toBeUndefined();
    }
  });

  it("maps the Lesson 1 trial fixture so each game screen has its clip", () => {
    const screens = resolve(explorerM1L1VoiceoverTrialPayload(), "explorer", 1).screens;
    const games = screens.filter((screen) => screen.type !== "narrative-bonus" && screen.type !== "completion");
    expect(games.map((screen) => screen.type)).toEqual([
      "word-drop",
      "bucket-sort",
      "multiple-choice",
      "rank-order",
      "hold-to-fill",
      "spotlight-rounds",
      "savings-goal",
    ]);
    expect(games.map((screen) => screen.audio?.src)).toEqual([
      "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-l1-s1-dd935bd4-v3.mp3",
      "https://gullnudronyguhkwppta.supabase.co/storage/v1/object/public/academy-media/audio/m1-v4/explorer/m1-l1-s2-drag-v4.mp3",
      "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-l1-s3-9c2aae39-v3.mp3",
      "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-l1-s4-dbe19dae-v3.mp3",
      "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-l1-s5-02c13968-v3.mp3",
      "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-l1-s6-57f6def3-v3.mp3",
      "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-l1-s7-3db5ee3f-v3.mp3",
    ]);
    expect(games.map((screen) => screen.audio?.durationMs)).toEqual([
      10527, 5669, 7758, 5303, 8438, 5303, 8438,
    ]);
    const beat1 = screens.find((screen) => screen.id === "explorer-m1-l1-beat1");
    expect(beat1?.type).toBe("narrative-bonus");
    if (beat1?.type === "narrative-bonus") {
      expect(beat1.audio).toEqual({
        src: "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-l1-beat1-a061808e-v3.mp3",
        durationMs: 38426,
      });
    }
    const beat2 = screens.find((screen) => screen.id === "explorer-m1-l1-beat2");
    expect(beat2?.type).toBe("narrative-bonus");
    if (beat2?.type === "narrative-bonus") {
      expect(beat2.audio).toEqual({
        src: "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-l1-beat2-b75e7382-v3.mp3",
        durationMs: 33202,
      });
    }
    const beat3 = screens.find((screen) => screen.id === "explorer-m1-l1-beat3");
    expect(beat3?.type).toBe("narrative-bonus");
    if (beat3?.type === "narrative-bonus") {
      expect(beat3.audio).toEqual({
        src: "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-l1-beat3-2fb07dfe-v3.mp3",
        durationMs: 30406,
      });
    }
    const intro = screens.find((screen) => screen.id === "explorer-m1-intro-beat1");
    expect(intro?.type).toBe("narrative-bonus");
    if (intro?.type === "narrative-bonus") {
      expect(intro.audio).toEqual({
        src: "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-intro-beat1-bd367ea1-v3.mp3",
        durationMs: 26227,
      });
    }
    const intro2 = screens.find((screen) => screen.id === "explorer-m1-intro-beat2");
    expect(intro2?.type).toBe("narrative-bonus");
    if (intro2?.type === "narrative-bonus") {
      expect(intro2.audio).toEqual({
        src: "/academy-audio/test-only/explorer-m1-l1-v3/explorer-m1-intro-beat2-48160a60-v3.mp3",
        durationMs: 19958,
      });
    }
    for (const screen of screens) {
      if (!("audio" in screen) || !screen.audio) continue;
      if (screen.audio.src.includes("m1-l1-s2-drag-v4.mp3")) {
        expect(screen.audio.src).toBe(
          "https://gullnudronyguhkwppta.supabase.co/storage/v1/object/public/academy-media/audio/m1-v4/explorer/m1-l1-s2-drag-v4.mp3",
        );
        expect(screen.audio.durationMs).toBe(5669);
        continue;
      }
      expect(screen.audio.src).toContain("/academy-audio/test-only/explorer-m1-l1-v3/");
      expect(screen.audio.src).not.toContain("slow");
    }
    for (const screen of games) {
      expect("credit" in screen ? screen.credit : undefined).toBeUndefined();
    }
    const credited = screens.filter(
      (screen) => screen.type === "narrative-bonus" && screen.credit,
    );
    expect(credited.length).toBeGreaterThan(0);
    expect(
      credited.every(
        (screen) => screen.type === "narrative-bonus" && screen.credit === "Voice created with Grok",
      ),
    ).toBe(true);
  });
});
