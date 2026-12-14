// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  BETA_TESTER_ENTRY_KEY,
  isBetaTesterQuery,
  readBetaTesterEntry,
  rememberBetaTesterEntry,
} from "@/lib/beta/beta-tester-entry";

describe("beta tester entry marker", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("accepts only the beta=1 query value", () => {
    expect(isBetaTesterQuery("1")).toBe(true);
    expect(isBetaTesterQuery("true")).toBe(false);
    expect(isBetaTesterQuery(null)).toBe(false);
  });

  it("remembers the marker for later account creation", () => {
    expect(readBetaTesterEntry()).toBe(false);
    rememberBetaTesterEntry();
    expect(window.sessionStorage.getItem(BETA_TESTER_ENTRY_KEY)).toBe("1");
    expect(readBetaTesterEntry()).toBe(true);
  });
});