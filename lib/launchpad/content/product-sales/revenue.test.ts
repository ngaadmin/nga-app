import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseProductCashCheckAnswer, type LaunchpadAnswers } from "@/lib/launchpad/content/answers";
import { computeProductProfit } from "@/lib/launchpad/content/product-sales/profit";
import { productRevenue } from "@/lib/launchpad/content/product-sales/revenue";
import { level5MoneyMade } from "@/lib/launchpad/content/budgeting/split";
import { fillServiceTemplate, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import type { LaunchpadFloor } from "@/lib/launchpad/content/types";

const root = process.cwd();
const template = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/service-template.json"), "utf8")) as ServiceTemplate;
const hjKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/handmade-jewelry.kit.json"), "utf8")) as LaunchpadKit;
const floors = fillServiceTemplate(template, hjKit).payload.floors as unknown as LaunchpadFloor[];

const log = {
  kind: "product-sales-log",
  version: 1,
  rows: [
    { product: "Earrings", qty: 5, totalPaid: 150, paymentMethod: "mixed", cashPaid: 100, digitalPaid: 50 },
    { product: "Rings", qty: 2, totalPaid: 35, paymentMethod: "mixed", cashPaid: 25, digitalPaid: 10 },
  ],
  totalPaid: 185,
};
const keys = { salesLogFrom: "l5-product-sales-log", costsFrom: "l2-costs", servicesFrom: "l1-offer" };

describe("Summary of sales results revenue", () => {
  it("parses new saves that only store cashFloat and the totals", () => {
    const parsed = parseProductCashCheckAnswer({ kind: "product-cash-check", version: 1, cashFloat: 25, totalCashSales: 125, totalDigitalSales: 60, totalRevenue: 160 });
    expect(parsed?.cashFloat).toBe(25);
    expect(parsed?.totalRevenue).toBe(160);
  });

  it("still parses older Check your sales total saves and treats starting change as the cash float", () => {
    const older = { kind: "product-cash-check", version: 1, startingChange: 20, cashInJar: 145, cashEarned: 125, notesTotal: 185, digitalPayments: 60, match: "exact" };
    const parsed = parseProductCashCheckAnswer(older);
    expect(parsed?.startingChange).toBe(20);
    expect(parsed?.cashFloat).toBeUndefined();
    const rev = productRevenue({ "l5-product-sales-log": log, "l5-product-cash-check": older } as unknown as LaunchpadAnswers);
    expect(rev).toMatchObject({ cashTotal: 125, digitalTotal: 60, cashFloat: 20, totalRevenue: 165, summarySaved: true });
  });

  it("Cath's example: $125 cash + $60 digital - $25 float = $160", () => {
    const saved = { kind: "product-cash-check", version: 1, cashFloat: 25, totalCashSales: 125, totalDigitalSales: 60, totalRevenue: 160 };
    const answers = { "l5-product-sales-log": log, "l5-product-cash-check": saved } as unknown as LaunchpadAnswers;
    expect(productRevenue(answers).totalRevenue).toBe(160);
    expect(level5MoneyMade(answers)).toBe("160");
  });

  it("falls back to the Log your sales total when Summary of sales results is not saved", () => {
    const answers = { "l5-product-sales-log": log } as unknown as LaunchpadAnswers;
    expect(productRevenue(answers)).toMatchObject({ totalRevenue: 185, summarySaved: false });
  });

  it("See your profit subtracts supply costs from Total revenue", () => {
    const base = computeProductProfit(floors, { "l5-product-sales-log": log } as unknown as LaunchpadAnswers, keys);
    const saved = { kind: "product-cash-check", version: 1, cashFloat: 25, totalCashSales: 125, totalDigitalSales: 60, totalRevenue: 160 };
    const withFloat = computeProductProfit(floors, { "l5-product-sales-log": log, "l5-product-cash-check": saved } as unknown as LaunchpadAnswers, keys);
    expect(base.totalProfit).toBe(Math.round((185 - base.totalSupplyCost) * 100) / 100);
    expect(withFloat.totalProfit).toBe(Math.round((160 - base.totalSupplyCost) * 100) / 100);
  });
});
