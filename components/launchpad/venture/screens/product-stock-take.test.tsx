// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fillServiceTemplate, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import type { LaunchpadFloor, LaunchpadProductSalesScreen } from "@/lib/launchpad/content/types";
import type { LaunchpadAnswer } from "@/lib/launchpad/content/answers";
import { ProductSalesFlow } from "@/components/launchpad/venture/screens/product-sales-flow";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const template = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/service-template.json"), "utf8")) as ServiceTemplate;
const hjKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/handmade-jewelry.kit.json"), "utf8")) as LaunchpadKit;
const { payload: hj } = fillServiceTemplate(template, hjKit);
const floors = hj.floors as unknown as LaunchpadFloor[];
const stock = floors
  .flatMap((f) => f.silvers.flatMap((s) => s.bronzes.flatMap((b) => b.tasks.flatMap((t) => t.screens))))
  .find((sc) => sc.type === "product-sales" && sc.step === "stock-take") as LaunchpadProductSalesScreen;

const log = {
  kind: "product-sales-log" as const,
  version: 1 as const,
  rows: [
    { product: "Earrings", qty: 4, totalPaid: 32, paymentMethod: "cash", cashPaid: 32, digitalPaid: 0 },
    { product: "Necklace with pendant", qty: 2, totalPaid: 20, paymentMethod: "cash", cashPaid: 20, digitalPaid: 0 },
  ],
  totalPaid: 52,
};
const offer = { kind: "selection" as const, version: 1 as const, selected: ["earrings", "necklace-with-pendant"] };

afterEach(cleanup);
const cont = () => screen.getByRole("button", { name: /continue/i }) as HTMLButtonElement;
const started = (v: string) => fireEvent.change(document.querySelector("#ps-stock-started") as HTMLInputElement, { target: { value: v } });
const left = () => (document.querySelector("#ps-stock-left")?.textContent || "").trim();
const sold = () => (document.querySelector("[data-stock-sold]")?.textContent || "").trim();

describe("Level 5 product: Do your stock take pulls Sold from Log your sales", () => {
  it("pre-fills products and Sold from the sales log, takes Started with, and calculates Left over", () => {
    const onFinish = vi.fn();
    render(<ProductSalesFlow screen={stock} answers={{ "l1-offer": offer, "l5-product-sales-log": log }} floors={floors} onExit={() => {}} onFinish={onFinish} />);
    const pills = [...document.querySelectorAll("[data-product-step='stock-take'] button")].map((b) => (b.textContent || "").trim());
    expect(pills).toContain("Earrings");
    expect(pills).toContain("Necklace with pendant");
    expect((document.querySelector("#ps-stock-product") as HTMLInputElement).value).toBe("Earrings");
    expect(document.querySelector("#ps-stock-left")?.tagName).toBe("P");
    expect(sold()).toContain("Sold: 4");
    expect(sold()).toContain(stock.stockTake!.soldFromLogHint!);
    expect(cont().disabled).toBe(true);
    started("10");
    expect(left()).toBe("6");
    fireEvent.click(screen.getByRole("button", { name: "Necklace with pendant" }));
    expect(sold()).toContain("Sold: 2");
    started("2");
    expect(left()).toBe("0");
    expect(cont().disabled).toBe(false);
    fireEvent.click(cont());
    // Section 2 stays the restock tick list.
    expect(screen.getByText(stock.stockTake!.section2Prompt)).toBeTruthy();
    fireEvent.change(document.querySelector("#ps-stock-top") as HTMLInputElement, { target: { value: "Earrings" } });
    fireEvent.click(cont());
    const saved = onFinish.mock.calls[0]![0] as LaunchpadAnswer & { rows: unknown[] };
    expect(saved.rows).toEqual([
      { product: "Earrings", started: 10, leftOver: 6, sold: 4 },
      { product: "Necklace with pendant", started: 2, leftOver: 0, sold: 2 },
    ]);
  });

  it("blocks Continue with a hint when Started with is less than Sold", () => {
    render(<ProductSalesFlow screen={stock} answers={{ "l1-offer": offer, "l5-product-sales-log": log }} floors={floors} onExit={() => {}} onFinish={() => {}} />);
    started("3");
    expect(cont().disabled).toBe(true);
    expect(screen.getByText(stock.stockTake!.startedBelowSoldHint!)).toBeTruthy();
    expect(left()).toBe("");
    started("4");
    expect(screen.queryByText(stock.stockTake!.startedBelowSoldHint!)).toBeNull();
  });

  it("falls back to Level 1 products with Sold 0 when nothing was logged", () => {
    render(<ProductSalesFlow screen={stock} answers={{ "l1-offer": offer }} floors={floors} onExit={() => {}} onFinish={() => {}} />);
    expect((document.querySelector("#ps-stock-product") as HTMLInputElement).value).toBe("Earrings");
    expect(sold()).toContain("Sold: 0");
    started("0");
    expect(left()).toBe("0");
  });
});
