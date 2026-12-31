import { describe, expect, it } from "vitest";

import {
  academyInteractionVoiceoverTrialEnabled,
  explorerPayloadForVoiceoverTrial,
} from "@/lib/academy/lessons/payload/test-only/explorer-m1-l1-voiceover-trial";
import type { LessonPayload } from "@/lib/academy/lessons/payload/types";

const stub: LessonPayload = {
  moduleNumber: 1,
  lessonNumber: 1,
  lessonTitle: "stub",
  moduleName: "stub",
  level: 1,
  characters: { explorer: "Lars", pathfinder: "Lars", maverick: "Lars", support: "Senna" },
  skillName: "",
  skillId: "",
  screens: [],
};

describe("explorer M1 L1 voiceover trial gate", () => {
  it("stays off in production", () => {
    expect(academyInteractionVoiceoverTrialEnabled({ VERCEL_ENV: "production" })).toBe(false);
    expect(
      academyInteractionVoiceoverTrialEnabled({
        VERCEL_ENV: "preview",
        NEXT_PUBLIC_VERCEL_ENV: "production",
      }),
    ).toBe(false);
  });

  it("turns on for preview and local development", () => {
    expect(academyInteractionVoiceoverTrialEnabled({ VERCEL_ENV: "preview" })).toBe(true);
    expect(academyInteractionVoiceoverTrialEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(academyInteractionVoiceoverTrialEnabled({ NODE_ENV: "test" })).toBe(false);
  });

  it("replaces only lesson 1 while the trial is on", () => {
    const preview = { VERCEL_ENV: "preview" };
    expect(explorerPayloadForVoiceoverTrial(1, stub, preview).lessonTitle).toBe(
      "The spending spree",
    );
    expect(explorerPayloadForVoiceoverTrial(2, stub, preview)).toBe(stub);
    expect(explorerPayloadForVoiceoverTrial(1, stub, { VERCEL_ENV: "production" })).toBe(stub);
  });
});
