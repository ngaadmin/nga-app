import { describe, expect, it } from "vitest";
import {
  historyStateWithStep,
  readTesterStep,
} from "@/lib/beta/tester-history";

describe("tester step history", () => {
  it("reads only steps 1 through 4", () => {
    expect(readTesterStep(null)).toBeNull();
    expect(readTesterStep({ testerStep: 2 })).toBe(2);
    expect(readTesterStep({ testerStep: 5 })).toBeNull();
    expect(readTesterStep({ testerStep: "1" })).toBeNull();
  });

  it("records the step without dropping other history fields", () => {
    expect(historyStateWithStep({ next: true }, 3)).toEqual({
      next: true,
      testerStep: 3,
    });
    expect(historyStateWithStep(null, 1)).toEqual({ testerStep: 1 });
  });
});
