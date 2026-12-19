import { describe, expect, it } from "vitest";
import { BUDGET_JARS, BUDGET_SPLIT_STEP, budgetPercents, earnedAmount, splitDollars, stepSplitPercent } from "@/lib/launchpad/content/budgeting/split";

const DEFAULT = [5, 15, 40, 40];

describe("budget split dollars", () => {
  it("splits 100 into 5, 15, 40 and 40", () => {
    expect(splitDollars(100, DEFAULT)).toEqual([5, 15, 40, 40]);
  });

  it("rounds each jar on its own, including a half dollar", () => {
    expect(splitDollars(250, DEFAULT)).toEqual([13, 37, 100, 100]);
  });

  it("treats an empty field as 100 and keeps a typed 0 as zero", () => {
    expect(earnedAmount("")).toBe(100);
    expect(splitDollars(earnedAmount(""), DEFAULT)).toEqual([5, 15, 40, 40]);
    expect(earnedAmount("0")).toBe(0);
    expect(splitDollars(0, DEFAULT)).toEqual([0, 0, 0, 0]);
  });

  it("rounds $200 at 0/15/40/40 to $0, $30, $80 and $80", () => {
    expect(splitDollars(200, [0, 15, 40, 40])).toEqual([0, 30, 80, 80]);
  });

  it("rounds each jar on its own when the percents do not use the whole dollar", () => {
    expect(splitDollars(1, DEFAULT)).toEqual([0, 0, 1, 0]);
    expect(splitDollars(2, [10, 10])).toEqual([0, 0]);
    expect(splitDollars(1, [10, 30])).toEqual([0, 0]);
    expect(splitDollars(3, DEFAULT).every((value) => Number.isInteger(value))).toBe(true);
  });

  it("steps 5 points from the current percent and stays inside 0 to 100", () => {
    expect(stepSplitPercent(12, 1)).toBe(17);
    expect(stepSplitPercent(12, -1)).toBe(7);
    expect(stepSplitPercent(3, -1)).toBe(0);
    expect(stepSplitPercent(98, 1)).toBe(100);
  });

  it("starts at the five-jar preset: Save 45, Spend 30, Grow 15, Give 5, Emergencies 5", () => {
    expect(BUDGET_JARS.map((jar) => jar.id)).toEqual(["save", "pay", "grow", "giving", "emergencies"]);
    expect(budgetPercents()).toEqual([45, 30, 15, 5, 5]);
    expect(budgetPercents().reduce((sum, value) => sum + value, 0)).toBe(100);
    expect(budgetPercents().every((value) => value % BUDGET_SPLIT_STEP === 0)).toBe(true);
  });

  it("splits $180 by the preset into $81, $54, $27, $9 and $9", () => {
    expect(splitDollars(180, budgetPercents())).toEqual([81, 54, 27, 9, 9]);
  });
});

describe("splitDollars sums to Money made", () => {
  it("adds up exactly with percents that total 100", () => {
    const dollars = splitDollars(99, [10, 15, 30, 45]);
    expect(dollars.reduce((a, b) => a + b, 0)).toBe(99);
    expect(dollars).toEqual([10, 15, 30, 44]);
    for (let made = 0; made <= 500; made += 1) {
      for (const pcts of [[5, 15, 40, 40], [10, 15, 30, 45], [33, 33, 34, 0], [1, 2, 3, 94]]) {
        expect(splitDollars(made, pcts).reduce((a, b) => a + b, 0)).toBe(made);
      }
    }
  });
});
