import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fillServiceTemplate, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import { restockSupplyOptionsWithLogged, supplyMatchWords } from "@/lib/launchpad/content/product-sales/profit";

const root = process.cwd();
const template = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/service-template.json"), "utf8")) as ServiceTemplate;
const hjKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/handmade-jewelry.kit.json"), "utf8")) as LaunchpadKit;
const { payload: hj } = fillServiceTemplate(template, hjKit);
const keys = { costsFrom: "l2-costs", servicesFrom: "l1-offer", salesLogFrom: "l5-product-sales-log" };
const offer = { kind: "selection" as const, version: 1 as const, selected: ["earrings"] };
const logWith = (...products: string[]) => ({
  kind: "product-sales-log" as const,
  version: 1 as const,
  rows: [
    { product: "Earrings", qty: 3, totalPaid: 15, paymentMethod: "cash" },
    ...products.map((product) => ({ product, qty: 1, totalPaid: 5, paymentMethod: "cash" })),
  ],
  totalPaid: 20,
});
const labels = (answers: Record<string, unknown>) =>
  restockSupplyOptionsWithLogged(hj.floors, answers as never, keys).map((s) => s.label);

describe("Stock take Section 2 inherits preset supplies for newly added products", () => {
  it("normalizes singular and plural words", () => {
    expect(supplyMatchWords("Beaded bracelets and Keychains")).toEqual(["beaded", "bracelet", "keychain"]);
    expect(supplyMatchWords("Earrings")).toEqual(["earring"]);
  });

  it("inherits clay preset supplies for a new Clay magnets product when the learner's Level 2 list has no clay", () => {
    const costs = {
      kind: "costs" as const,
      version: 1 as const,
      chosenServiceIds: ["earrings"],
      startup: { marketing: [], starterGear: [], done: true },
      ongoing: [{ serviceId: "earrings", lines: [{ id: "earring-backs", label: "Earring backs", amount: 0.25 }] }],
    };
    const base = labels({ "l1-offer": offer, "l2-costs": costs, "l5-product-sales-log": logWith() });
    expect(base).toEqual(["Earring backs"]);
    const withClay = labels({ "l1-offer": offer, "l2-costs": costs, "l5-product-sales-log": logWith("Clay magnets") });
    expect(withClay).toEqual(["Earring backs", "Polymer clay"]);
  });

  it("inherits a known product type's supplies when a new product names that type", () => {
    const ringsOnly = { kind: "selection" as const, version: 1 as const, selected: ["rings"] };
    const out = labels({ "l1-offer": ringsOnly, "l5-product-sales-log": logWith("Keychains") });
    expect(out).toEqual(expect.arrayContaining(["Keyrings", "Bag charm clips"]));
  });

  it("adds no guessed supplies for a genuinely unknown product", () => {
    const base = labels({ "l1-offer": offer, "l5-product-sales-log": logWith() });
    const unknown = labels({ "l1-offer": offer, "l5-product-sales-log": logWith("Lemonade") });
    expect(unknown).toEqual(base);
  });
});
