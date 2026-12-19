import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseProductSalesLogAnswer, salesLogSplit } from "@/lib/launchpad/content/answers";
import { assemblePitch, splitFromShare, splitLeadingStop } from "@/components/launchpad/venture/screens/product-sales-flow";
import { fillServiceTemplate, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";

const root = process.cwd();
const template = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/service-template.json"), "utf8")) as ServiceTemplate;
const hjKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/handmade-jewelry.kit.json"), "utf8")) as LaunchpadKit;

describe("Level 5 product tweaks: pitch punctuation and sales log slider", () => {
  it("moves a leading full stop off the start of a pitch connector", () => {
    expect(splitLeadingStop(". Every item is")).toEqual({ stop: ".", rest: "Every item is" });
    expect(splitLeadingStop(".")).toEqual({ stop: ".", rest: "" });
    expect(splitLeadingStop(", and I started because")).toEqual({ stop: "", rest: ", and I started because" });
  });

  it("assembles the saved pitch into clean sentences", () => {
    expect(
      assemblePitch(["Hi! I make ", "handmade jewelry", ", and I started because", "I love making things by hand", ". Every item is", "made by hand with care", ".", "Would you like to take one home today?"]),
    ).toBe("Hi! I make handmade jewelry, and I started because I love making things by hand. Every item is made by hand with care. Would you like to take one home today?");
  });

  it("splits the total between cash and digital so both always add up to the total", () => {
    expect(splitFromShare(18, 0)).toEqual({ cashPaid: 18, digitalPaid: 0 });
    expect(splitFromShare(18, 1)).toEqual({ cashPaid: 0, digitalPaid: 18 });
    expect(splitFromShare(18, 8 / 18)).toEqual({ cashPaid: 10, digitalPaid: 8 });
    expect(splitFromShare(0, 0.5)).toEqual({ cashPaid: 0, digitalPaid: 0 });
    const cents = splitFromShare(10.5, 0.5);
    expect(Math.round((cents.cashPaid + cents.digitalPaid) * 100) / 100).toBe(10.5);
    const odd = splitFromShare(7.77, 0.333);
    expect(Math.round((odd.cashPaid + odd.digitalPaid) * 100) / 100).toBe(7.77);
  });

  it("keeps older sales log rows readable and derives the payment method", () => {
    const old = parseProductSalesLogAnswer({
      kind: "product-sales-log",
      version: 1,
      rows: [
        { product: "Earrings", qty: 4, totalPaid: 32, paymentMethod: "cash" },
        { product: "Keychains", qty: 3, totalPaid: 18, paymentMethod: "digital-adult" },
      ],
    });
    expect(old?.rows[0]).toMatchObject({ cashPaid: 32, digitalPaid: 0, paymentMethod: "cash" });
    expect(old?.rows[1]).toMatchObject({ cashPaid: 0, digitalPaid: 18, paymentMethod: "digital" });

    const mixed = parseProductSalesLogAnswer({
      kind: "product-sales-log",
      version: 1,
      rows: [{ product: "Rings", qty: 2, totalPaid: 18, cashPaid: 10, digitalPaid: 8 }],
    });
    expect(mixed?.rows[0]).toMatchObject({ cashPaid: 10, digitalPaid: 8, paymentMethod: "mixed" });
    expect(salesLogSplit({ product: "Rings", qty: 1, totalPaid: 5, paymentMethod: "cash", digitalPaid: 99 })).toEqual({ cashPaid: 0, digitalPaid: 5 });
  });

  it("gives the product Log your sales screen slider labels and Level 1 pre-fill, with no 'with an adult'", () => {
    const { payload } = fillServiceTemplate(template, hjKit);
    const screens = payload.floors
      .find((f) => f.level === 5)!
      .silvers.flatMap((s) => s.bronzes)
      .flatMap((b) => b.tasks)
      .flatMap((t) => t.screens);
    const log = screens.find((s) => s.type === "product-sales" && s.step === "sales-log");
    expect(log?.type === "product-sales" && log.salesLog?.productsFrom).toBe("l1-offer");
    expect(log?.type === "product-sales" && log.salesLog?.cashLabel).toBe("Cash");
    expect(log?.type === "product-sales" && log.salesLog?.digitalLabel).toBe("Digital");
    expect(JSON.stringify(log)).not.toContain("with an adult");
  });
});
