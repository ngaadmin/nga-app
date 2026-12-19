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

    // Screen 9B: reuses delivery record under record_the_job with trackerLine dropped
    const s9b = screens[10]!;
    expect(s9b.type === "delivery" && s9b.step === "record" && s9b.answerKey === "record_the_job").toBe(true);
    if (s9b.type === "delivery" && s9b.record) {
      expect(s9b.record.trackerLine).toBeUndefined();
      expect(s9b.title).toBe("See what you kept");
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
    expect(json).toContain("Prepaid holiday gift packs");
    expect(json).toContain("Build product bundles");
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
});
