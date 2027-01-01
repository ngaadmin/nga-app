import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_STORY_VOICE_SPEED,
  STORY_VOICE_SPEED_KEY,
  nextStoryVoiceSpeed,
  readStoryVoiceSpeed,
  storyClipDurationAtSpeed,
  storyVoiceSpeedLabel,
  writeStoryVoiceSpeed,
} from "@/lib/academy/lessons/story-audio/voice-speed";

function installStorage(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed));
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  });
  return store;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("story voice speed", () => {
  it("defaults to 1x and cycles 1x to 1.25x to 0.75x", () => {
    expect(DEFAULT_STORY_VOICE_SPEED).toBe(1);
    expect(nextStoryVoiceSpeed(1)).toBe(1.25);
    expect(nextStoryVoiceSpeed(1.25)).toBe(0.75);
    expect(nextStoryVoiceSpeed(0.75)).toBe(1);
    expect(storyVoiceSpeedLabel(1.25)).toBe("1.25x");
  });

  it("persists the chosen speed on the device", () => {
    const store = installStorage();
    expect(readStoryVoiceSpeed()).toBe(1);
    writeStoryVoiceSpeed(0.75);
    expect(readStoryVoiceSpeed()).toBe(0.75);
    expect(store.get(STORY_VOICE_SPEED_KEY)).toBe("0.75");
  });

  it("ignores a stored value that is not one of the three speeds", () => {
    installStorage({ [STORY_VOICE_SPEED_KEY]: "2" });
    expect(readStoryVoiceSpeed()).toBe(1);
  });

  it("scales the AUDIO_MS label by the chosen speed", () => {
    expect(storyClipDurationAtSpeed(10000, 1)).toBe(10000);
    expect(storyClipDurationAtSpeed(10000, 1.25)).toBe(8000);
    expect(storyClipDurationAtSpeed(9000, 0.75)).toBe(12000);
  });
});
