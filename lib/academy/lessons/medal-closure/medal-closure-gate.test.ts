import { describe, expect, it } from "vitest";
import {
  isMedalClosureLesson,
  medalClosurePreviewEnabled,
} from "@/lib/academy/lessons/medal-closure/medal-closure-gate";

describe("medal closure preview gate", () => {
  it("stays off in production and on nga-beta", () => {
    expect(medalClosurePreviewEnabled({ VERCEL_ENV: "production" })).toBe(false);
    expect(
      medalClosurePreviewEnabled({
        VERCEL_ENV: "preview",
        NEXT_PUBLIC_VERCEL_ENV: "production",
      }),
    ).toBe(false);
  });

  it("turns on for preview and local development", () => {
    expect(medalClosurePreviewEnabled({ VERCEL_ENV: "preview" })).toBe(true);
    expect(medalClosurePreviewEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(medalClosurePreviewEnabled({ NODE_ENV: "test" })).toBe(false);
  });

  it("names lessons 7, 8, and 9", () => {
    expect(isMedalClosureLesson(6)).toBe(false);
    expect(isMedalClosureLesson(7)).toBe(true);
    expect(isMedalClosureLesson(9)).toBe(true);
  });
});
