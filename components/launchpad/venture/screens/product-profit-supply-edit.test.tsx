// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fillServiceTemplate, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import type { LaunchpadFloor, LaunchpadProductSalesScreen } from "@/lib/launchpad/content/types";
import { parseLaunchpadAnswers, type LaunchpadAnswer, type LaunchpadAnswers } from "@/lib/launchpad/content/answers";
import {
  computeProductProfit,
  computeProductProfitWithOverrides,
  PRODUCT_SUPPLY_COSTS_KEY,
} from "@/lib/launchpad/content/product-sales/profit";
import { ProductSalesFlow } from "@/components/launchpad/venture/screens/product-sales-flow";

const root = process.cwd();
const template = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/service-template.json"), "utf8")) as ServiceTemplate;
const hjKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/handmade-jewelry.kit.json"), "utf8")) as LaunchpadKit;
const { payload: hj } = fillServiceTemplate(template, hjKit);
const floors = hj.floors as unknown as LaunchpadFloor[];
const screens = floors.flatMap((f) => f.silvers.flatMap((s) => s.bronzes.flatMap((b) => b.tasks.flatMap((t) => t.screens))));
const profitScreen = screens.find((sc) => sc.type === "product-sales" && sc.step === "profit-summary") as LaunchpadProductSalesScreen;
const keys = { costsFrom: "l2-costs", servicesFrom: "l1-offer", salesLogFrom: "l5-product-sales-log" };

// Earrings: Level 2 per-piece cost $1.10. Bag tags is not a Level 1 product, so it is estimated
// from the average of the chosen products: (1.10 + 1.75) / 2 = $1.43.
const answers = {
  "l1-offer": { kind: "selection", version: 1, selected: ["earrings", "necklace-with-pendant"] },
  "l5-product-sales-log": {
    kind: "product-sales-log",
    version: 1,
    rows: [
      { product: "Earrings", qty: 4, totalPaid: 32, paymentMethod: "cash", cashPaid: 32, digitalPaid: 0 },
      { product: "Bag tags", qty: 2, totalPaid: 16, paymentMethod: "cash", cashPaid: 16, digitalPaid: 0 },
    ],
    totalPaid: 48,
  },
} as unknown as LaunchpadAnswers;

afterEach(cleanup);

const input = (i: number) => document.querySelector('[data-profit-supply-input="' + i + '"]') as HTMLInputElement;
const text = (sel: string) => (document.querySelector(sel)?.textContent ?? "").replace(/\s+/g, " ");

function show(a: LaunchpadAnswers = answers, onSaveAnswer = vi.fn(), onFinish = vi.fn()) {
  render(
    <ProductSalesFlow
      screen={profitScreen}
      answers={a}
      floors={floors}
      onExit={() => {}}
      onFinish={onFinish}
      onSaveAnswer={onSaveAnswer}
    />,
  );
  return { onSaveAnswer, onFinish };
}

describe("See your profit: editable supply costs", () => {
  it("pre-populates each product's supply cost from Level 2 cost x units sold", () => {
    const base = computeProductProfit(floors, answers, keys);
    expect(base.rows.map((r) => [r.product, r.supplyCost, r.estimated])).toEqual([
      ["Earrings", 4.4, false],
      ["Bag tags", 2.86, true],
    ]);
    show();
    expect(input(0).value).toBe("4.40");
    expect(input(1).value).toBe("2.86");
    expect(input(0).readOnly).toBe(false);
    expect(text('[data-profit-estimated="1"]')).toContain("(estimated)");
    expect(text('[data-profit-value="0"]')).toContain("$27.60");
    expect(text("[data-profit-total]")).toContain("$40.74");
  });

  it("recalculates that product's profit and Total profit live while the learner edits", () => {
    const { onSaveAnswer } = show();
    fireEvent.change(input(0), { target: { value: "2" } });
    expect(input(0).value).toBe("2");
    expect(text('[data-profit-value="0"]')).toContain("$30");
    expect(text('[data-profit-value="1"]')).toContain("$13.14");
    // 48 - (2 + 2.86) = 43.14
    expect(text("[data-profit-total]")).toContain("$43.14");
    expect(onSaveAnswer).toHaveBeenLastCalledWith(PRODUCT_SUPPLY_COSTS_KEY, {
      kind: "product-supply-costs",
      version: 1,
      rows: [{ index: 0, product: "Earrings", supplyCost: 2 }],
    });
  });

  it("lets the learner type decimals without rewriting the text, and treats empty as 0 on blur", () => {
    show();
    fireEvent.change(input(1), { target: { value: "1." } });
    expect(input(1).value).toBe("1.");
    fireEvent.change(input(1), { target: { value: "1.5" } });
    expect(input(1).value).toBe("1.5");
    expect(text('[data-profit-value="1"]')).toContain("$14.50");
    fireEvent.change(input(1), { target: { value: "1.555" } });
    expect(input(1).value).toBe("1.5");
    fireEvent.change(input(1), { target: { value: "" } });
    expect(text('[data-profit-value="1"]')).toContain("$16");
    fireEvent.blur(input(1));
    expect(input(1).value).toBe("0");
  });

  it("keeps an edited supply cost when See your profit is reopened, including after a save/reload", () => {
    const savedOverride = {
      kind: "product-supply-costs",
      version: 1,
      rows: [{ index: 0, product: "Earrings", supplyCost: 2 }],
    } as LaunchpadAnswer;
    const reloaded = parseLaunchpadAnswers(JSON.parse(JSON.stringify({ ...answers, [PRODUCT_SUPPLY_COSTS_KEY]: savedOverride })));
    show(reloaded);
    expect(input(0).value).toBe("2");
    expect(input(1).value).toBe("2.86");
    expect(text('[data-profit-value="0"]')).toContain("$30");
    expect(text("[data-profit-total]")).toContain("$43.14");
  });

  it("ignores a saved change when a different product now sits in that sales row", () => {
    const moved = {
      ...answers,
      [PRODUCT_SUPPLY_COSTS_KEY]: { kind: "product-supply-costs", version: 1, rows: [{ index: 0, product: "Rings", supplyCost: 2 }] },
    } as unknown as LaunchpadAnswers;
    expect(computeProductProfitWithOverrides(floors, moved, keys).rows[0]?.supplyCost).toBe(4.4);
  });

  it("saves the edits on Continue and still records the sales under record_the_job", () => {
    const { onSaveAnswer, onFinish } = show();
    fireEvent.change(input(1), { target: { value: "1" } });
    fireEvent.click(document.querySelector("button:last-of-type") ?? document.body);
    const cont = [...document.querySelectorAll("button")].find((b) => /^continue$/i.test(b.textContent ?? ""));
    fireEvent.click(cont!);
    expect(onSaveAnswer).toHaveBeenLastCalledWith(PRODUCT_SUPPLY_COSTS_KEY, {
      kind: "product-supply-costs",
      version: 1,
      rows: [{ index: 1, product: "Bag tags", supplyCost: 1 }],
    });
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ kind: "record-job" }));
  });
});
