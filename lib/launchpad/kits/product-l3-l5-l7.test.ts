import { computeProductProfit, restockSupplyOptions } from "@/lib/launchpad/content/product-sales/profit";
import { handbookPages } from "@/lib/launchpad/venture-test/handbook";
import { EMPTY_VENTURE_TEST_PROGRESS } from "@/lib/launchpad/venture-test/venture-test-progress";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  parseProductCashCheckAnswer,
  parseProductSalesLogAnswer,
  parseProductStockTakeAnswer,
} from "@/lib/launchpad/content/answers";
import { fillServiceTemplate, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import { checkLaunchpadVenturePayload } from "@/lib/launchpad/content/check-payload";

const root = process.cwd();
const template = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/service-template.json"), "utf8")) as ServiceTemplate;
const hjKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/handmade-jewelry.kit.json"), "utf8")) as LaunchpadKit;
const lawnKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/lawn-mowing.kit.json"), "utf8")) as LaunchpadKit;
const dogKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/dog-walking.kit.json"), "utf8")) as LaunchpadKit;

describe("Product L3, L5 Separate Product Branch, and L7 updates", () => {
  const { payload: hj, problems: hjProblems } = fillServiceTemplate(template, hjKit);
  const { payload: dog } = fillServiceTemplate(template, dogKit);
  const { payload: lawn } = fillServiceTemplate(template, lawnKit);

  it("fills Handmade Jewelry with zero problems and passes full payload validation", () => {
    expect(hjProblems).toEqual([]);
    expect(() => checkLaunchpadVenturePayload(hj)).not.toThrow();
  });

  it("applies Level 3 product updates (Agree the order, excludes l3-s1-b3, Finishing up a sale)", () => {
    const l3s1 = hj.floors.find((f) => f.level === 3)!.silvers.find((s) => s.id === "l3-s1")!;
    expect(l3s1.bronzes.map((b) => b.id)).toEqual(["l3-s1-b1", "l3-s1-b2", "l3-s1-b4"]);
    expect(l3s1.bronzes.find((b) => b.id === "l3-s1-b2")!.title).toBe("Agree the order");
    expect(l3s1.bronzes.find((b) => b.id === "l3-s1-b4")!.title).toBe("Finishing up a sale");
  });

  it("builds the finalized Level 5 Separate Product Branch (3 Silvers, 9 Bronzes, 11 screens)", () => {
    const f5 = hj.floors.find((f) => f.level === 5)!;
    expect(f5.gold.title).toBe("Make your first sales, serve buyers well, and know what you earned.");
    expect(f5.silvers.map((s) => ({ id: s.id, title: s.title }))).toEqual([
      { id: "l5-s1", title: "Plan your sales" },
      { id: "l5-s2", title: "Make the sale" },
      { id: "l5-s3", title: "Track your sales" },
    ]);

    const bronzes = f5.silvers.flatMap((s) => s.bronzes);
    expect(bronzes).toHaveLength(9);
    const screens = bronzes.flatMap((b) => b.tasks.flatMap((t) => t.screens));
    expect(screens).toHaveLength(11);

    // Screen 1: Online (with an adult) stays visible for all cohorts
    const s1 = screens[0]!;
    expect(s1.type === "product-sales" && s1.options?.some((o) => o.label === "Online (with an adult)")).toBe(true);

    // Screen 4A: 4-blank pitch builder with boys option + take home option
    const s4a = screens[3]!;
    expect(s4a.type === "product-sales" && s4a.step === "pitch-builder").toBe(true);
    if (s4a.type === "product-sales" && s4a.pitch) {
      expect(s4a.pitch.defaultProduct).toBe("handmade jewelry");
      expect(s4a.pitch.blank3Options.some((o) => o.label === "made in styles that boys love to wear too")).toBe(true);
      expect(s4a.pitch.blank4Options.some((o) => o.label === "Would you like to take one home today?")).toBe(true);
    }

    // Items 1-3: checklists render on one single screen (no perPage) and carry first-person past-tense workbook headings
    for (const idx of [0, 1, 2]) {
      const sc = screens[idx]!;
      expect(sc.type === "product-sales" && sc.step === "checklist-pick" && sc.perPage === undefined).toBe(true);
      expect(sc.type === "product-sales" && Boolean(sc.handbookLabel)).toBe(true);
    }

    // Item 4: Screen 4B is single-screen pitch-playback reading l5-product-pitch
    const s4b = screens[4]!;
    expect(s4b.type === "product-sales" && s4b.step === "pitch-playback" && s4b.title === "Practice your pitch").toBe(true);
    if (s4b.type === "product-sales" && s4b.pitchPlayback) {
      expect(s4b.pitchPlayback.pitchFrom).toBe("l5-product-pitch");
    }

    // Item 6: Screen 8 stock take wires Level 2 supplies
    const s8 = screens[8]!;
    expect(s8.type === "product-sales" && s8.step === "stock-take" && s8.stockTake?.costsFrom === "l2-costs").toBe(true);

    // Item 7: Screen 9A is single-screen Cash + Digital reconciliation
    const s9a = screens[9]!;
    expect(s9a.type === "product-sales" && s9a.step === "cash-check" && s9a.title === "Summary of sales results").toBe(true);

    // Item 8: Screen 9B is auto-calculated profit-summary under record_the_job
    const s9b = screens[10]!;
    expect(s9b.type === "product-sales" && s9b.step === "profit-summary" && s9b.answerKey === "record_the_job").toBe(true);
    if (s9b.type === "product-sales" && s9b.profitSummary) {
      expect(s9b.title).toBe("See your profit");
      expect(s9b.profitSummary.salesLogFrom).toBe("l5-product-sales-log");
      expect(s9b.profitSummary.costsFrom).toBe("l2-costs");
    }

    // Zero em dashes and zero they/them/their across the entire Level 5 product branch
    const l5Json = JSON.stringify(f5);
    expect(l5Json.includes("\u2014")).toBe(false);
    expect(l5Json).not.toMatch(/\b(they|them|their|theirs|themselves)\b/i);
  });

  it("leaves Level 5 service businesses (Dog Walking & Lawn Mowing) 100% frozen and untouched", () => {
    for (const svc of [dog, lawn]) {
      const f5 = svc.floors.find((f) => f.level === 5)!;
      expect(f5.gold.title).toBe("Do the job well, get paid, and know what you earned.");
      expect(f5.silvers.map((s) => s.id)).toEqual(["l5-s2", "l5-s3"]);
      expect(f5.silvers[0]!.title).toBe("Do the job");
      expect(f5.silvers[0]!.bronzes.map((b) => b.id)).toEqual(["l5-s2-b1", "l5-s2-b2"]);
    }
  });

  it("keeps Level 7 product swaps intact", () => {
    const f7 = hj.floors.find((f) => f.level === 7)!;
    const json = JSON.stringify(f7);
    expect(json).toContain("Making and selling");
    // Level 7 Grow uses the kit's Cath-approved product Grow ideas (19 Dec 2026).
    for (const label of ["Offer DIY craft kits", "Host a workshop or party session", "Build gift sets and bundles", "Add a new product line", "Sell in a new location"]) {
      expect(json).toContain(label);
    }
    expect(json).not.toContain("Offer subscriptions and prepays");
  });

  it("parses and auto-calculates Screen 7, 8, and 9A answers cleanly", () => {
    const log = parseProductSalesLogAnswer({
      kind: "product-sales-log",
      version: 1,
      rows: [
        { product: "Clay earrings", qty: 4, totalPaid: 32, paymentMethod: "cash" },
        { product: "Keychains", qty: 3, totalPaid: 18, paymentMethod: "digital-adult" },
      ],
    });
    expect(log?.totalPaid).toBe(50);

    const stock = parseProductStockTakeAnswer({
      kind: "product-stock-take",
      version: 1,
      rows: [{ product: "Clay earrings", started: 10, leftOver: 6 }],
      topSeller: "Clay earrings",
      restock: "Hooks",
    });
    expect(stock?.rows[0]?.sold).toBe(4);

    const cash = parseProductCashCheckAnswer({
      kind: "product-cash-check",
      version: 1,
      startingChange: 20,
      cashInJar: 70,
      notesTotal: 50,
      match: "exact",
    });
    expect(cash?.cashEarned).toBe(50);
  });

  it("computes Level 2 restock supply tick options and multi-quantity profit with estimated extra products", () => {
    const answers = {
      "l1-offer": { kind: "selection" as const, version: 1 as const, selected: ["earrings", "necklace-with-pendant"] },
      "l5-product-sales-log": {
        kind: "product-sales-log" as const,
        version: 1 as const,
        rows: [
          { product: "Earrings", qty: 4, totalPaid: 32, paymentMethod: "mixed", cashPaid: 20, digitalPaid: 12 },
          { product: "Beaded phone charms", qty: 2, totalPaid: 16, paymentMethod: "cash", cashPaid: 16, digitalPaid: 0 },
        ],
        totalPaid: 48,
      },
    };
    const supplies = restockSupplyOptions(hj.floors, answers, { costsFrom: "l2-costs", servicesFrom: "l1-offer" });
    expect(supplies.map((s) => s.label)).toEqual([
      "Polymer clay",
      "Glossy finish",
      "Connectors",
      "Earring backs",
      "Pendant cords",
      "Necklace clasps",
    ]);

    const profit = computeProductProfit(hj.floors, answers, {
      salesLogFrom: "l5-product-sales-log",
      costsFrom: "l2-costs",
      servicesFrom: "l1-offer",
    });
    expect(profit.rows).toHaveLength(2);
    // Earrings: 4 * $1.10 = $4.40 supply cost -> $27.60 profit
    expect(profit.rows[0]?.supplyCost).toBe(4.4);
    expect(profit.rows[0]?.profit).toBe(27.6);
    expect(profit.rows[0]?.estimated).toBe(false);
    // Extra product: avg of Earrings ($1.10) + Necklace ($1.75) = $1.43 -> 2 * $1.43 = $2.86 -> $13.14 profit
    expect(profit.rows[1]?.estimated).toBe(true);
    expect(profit.rows[1]?.supplyCost).toBe(2.86);
    expect(profit.rows[1]?.profit).toBe(13.14);
    expect(profit.totalProfit).toBe(40.74);
  });

  it("expands product L5 workbook sheets to product-plan and product-profit while leaving Dog Walking untouched", () => {
    const allTasks = (floors: typeof hj.floors) =>
      floors.flatMap((f) => f.silvers.flatMap((s) => s.bronzes.flatMap((b) => b.tasks.map((t) => t.id))));
    const hjDone = { ...EMPTY_VENTURE_TEST_PROGRESS, completedTaskIds: allTasks(hj.floors) };
    const hjL5Sheets = handbookPages(hjDone, hj.floors).filter((p) => p.level === 5).map((p) => p.sheet);
    expect(hjL5Sheets).toEqual(["product-plan-a", "product-plan-b", "product-sales-day", "product-sales-record", "product-stock-take", "product-feedback", "product-profit"]);

    const dogDone = { ...EMPTY_VENTURE_TEST_PROGRESS, completedTaskIds: allTasks(dog.floors) };
    const dogL5Sheets = handbookPages(dogDone, dog.floors).filter((p) => p.level === 5).map((p) => p.sheet);
    expect(dogL5Sheets).toEqual(["ready-before", "ready-after", "order-tracker", "job-record"]);
  });
});
