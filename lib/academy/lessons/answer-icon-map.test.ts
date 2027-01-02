import { describe, expect, it } from "vitest";

import { ANSWER_ICON_BY_EMOJI, answerIconFileName } from "@/lib/academy/lessons/answer-icon-map";

describe("answer icon map", () => {
  it("maps the Module 1 candy and cash emojis to Jasper icon ids", () => {
    expect(ANSWER_ICON_BY_EMOJI["🍬"]).toBe("candy");
    expect(ANSWER_ICON_BY_EMOJI["💵"]).toBe("cash");
    expect(ANSWER_ICON_BY_EMOJI["👍"]).toBe("true-thumbs");
    expect(answerIconFileName("candy")).toBe("answer-icon-candy-40-jasper-2jan.png");
  });

  it("leaves an unmapped glyph without an icon so the emoji can stay", () => {
    expect(ANSWER_ICON_BY_EMOJI["not-an-emoji"]).toBeUndefined();
  });
});
