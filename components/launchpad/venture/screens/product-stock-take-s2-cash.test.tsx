// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fillServiceTemplate, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import type { LaunchpadFloor, LaunchpadProductSalesScreen } from "@/lib/launchpad/content/types";
import type { LaunchpadAnswer } from "@/lib/launchpad/content/answers";
import { ProductSalesFlow } from "@/components/launchpad/venture/screens/product-sales-flow";
import { kitRestockSupplyGroups, unknownRestockProducts } from "@/lib/launchpad/content/product-sales/profit";

const root = process.cwd();
const template = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/service-template.json"), "utf8")) as ServiceTemplate;
const hjKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/handmade-jewelry.kit.json"), "utf8")) as LaunchpadKit;
const { payload: hj } = fillServiceTemplate(template, hjKit);
const floors = hj.floors as unknown as LaunchpadFloor[];
const screens = floors.flatMap((f) => f.silvers.flatMap((s) => s.bronzes.flatMap((b) => b.tasks.flatMap((t) => t.screens))));
const stock = screens.find((sc) => sc.type === "product-sales" && sc.step === "stock-take") as LaunchpadProductSalesScreen;
const cash = screens.find((sc) => sc.type === "product-sales" && sc.step === "cash-check") as LaunchpadProductSalesScreen;
const offer = { kind: "selection" as const, version: 1 as const, selected: ["earrings", "necklace-with-pendant"] };
const keys = { costsFrom: "l2-costs", servicesFrom: "l1-offer", salesLogFrom: "l5-product-sales-log" };

const logWith = (...extra: string[]) => ({
  kind: "product-sales-log" as const,
  version: 1 as const,
  rows: [
    { product: "Earrings", qty: 4, totalPaid: 32, paymentMethod: "cash", cashPaid: 32, digitalPaid: 0 },
    { product: "Necklace with pendant", qty: 2, totalPaid: 20, paymentMethod: "cash", cashPaid: 20, digitalPaid: 0 },
    ...extra.map((product) => ({ product, qty: 1, totalPaid: 5, paymentMethod: "cash", cashPaid: 5, digitalPaid: 0 })),
  ],
  totalPaid: 52 + extra.length * 5,
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

const cont = () => screen.getByRole("button", { name: /^continue$/i }) as HTMLButtonElement;
function toSection2() {
  for (const input of [...document.querySelectorAll("#ps-stock-started")] as HTMLInputElement[]) {
    fireEvent.change(input, { target: { value: "10" } });
  }
  // Fill each product tab's Started with.
  const tabs = [...document.querySelectorAll("[data-product-step='stock-take'] button")].filter((b) => !/remove|add another/i.test(b.textContent || ""));
  for (const t of tabs) {
    fireEvent.click(t);
    fireEvent.change(document.querySelector("#ps-stock-started") as HTMLInputElement, { target: { value: "10" } });
  }
  fireEvent.click(cont());
}

describe("Stock take Section 2: top seller dropdown and categorized supplies toggle", () => {
  it("top seller is a dropdown of the logged and stock take products, keeping a saved value", () => {
    render(<ProductSalesFlow screen={stock} answers={{ "l1-offer": offer, "l5-product-sales-log": logWith("Lemonade") }} floors={floors} onExit={() => {}} onFinish={() => {}} />);
    toSection2();
    const sel = document.querySelector("#ps-stock-top") as HTMLSelectElement;
    expect(sel.tagName).toBe("SELECT");
    const opts = [...sel.options].map((o) => o.value).filter(Boolean);
    expect(opts).toEqual(["Earrings", "Necklace with pendant", "Lemonade"]);
  });

  it("known products keep the preset tick list with no categorized toggle", () => {
    render(<ProductSalesFlow screen={stock} answers={{ "l1-offer": offer, "l5-product-sales-log": logWith("Clay magnets") }} floors={floors} onExit={() => {}} onFinish={() => {}} />);
    toSection2();
    expect(document.querySelector("[data-restock-list]")).toBeTruthy();
    expect(document.querySelector("[data-supply-picker]")).toBeNull();
    expect(unknownRestockProducts(floors, { "l1-offer": offer, "l5-product-sales-log": logWith("Clay magnets") } as never, keys)).toEqual([]);
  });

  it("an unknown product shows the closed toggle, opens a multi-select categorized list, and both Continues save the picks", () => {
    const onFinish = vi.fn();
    render(<ProductSalesFlow screen={stock} answers={{ "l1-offer": offer, "l5-product-sales-log": logWith("Lemonade") }} floors={floors} onExit={() => {}} onFinish={onFinish} />);
    toSection2();
    expect(unknownRestockProducts(floors, { "l1-offer": offer, "l5-product-sales-log": logWith("Lemonade") } as never, keys)).toEqual(["Lemonade"]);
    const picker = document.querySelector("[data-supply-picker]") as HTMLElement;
    expect(picker.getAttribute("data-supply-picker")).toBe("closed");
    expect(document.querySelector("[data-supply-picker-panel]")).toBeNull();
    expect(screen.getByText(stock.stockTake!.supplyPickerLabel!)).toBeTruthy();
    fireEvent.change(document.querySelector("#ps-stock-top") as HTMLSelectElement, { target: { value: "Lemonade" } });

    fireEvent.click(document.querySelector("[data-supply-picker-toggle]") as HTMLElement);
    expect((document.querySelector("[data-supply-picker]") as HTMLElement).getAttribute("data-supply-picker")).toBe("open");
    const groups = [...document.querySelectorAll("[data-supply-group]")].map((g) => g.getAttribute("data-supply-group"));
    expect(groups).toEqual(["Clay and finish", "Hardware and connectors", "Cords and attachments"]);
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes.map((b) => (b.textContent || "").trim())).toEqual([
      "Polymer clay",
      "Glossy finish",
      "Connectors",
      "Earring backs",
      "Necklace clasps",
      "Pendant cords",
      "Keyrings",
      "Bag charm clips",
    ]);
    // Multi-select across categories.
    fireEvent.click(screen.getByRole("checkbox", { name: "Polymer clay" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Keyrings" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Earring backs" }));
    expect(screen.getByRole("checkbox", { name: "Polymer clay" }).getAttribute("aria-checked")).toBe("true");

    // Close the toggle: picks stay and the closed label shows the count.
    fireEvent.click(document.querySelector("[data-supply-picker-toggle]") as HTMLElement);
    expect(document.querySelector("[data-supply-picker-panel]")).toBeNull();
    expect(screen.getByText("Choose supplies to restock (3 selected)")).toBeTruthy();

    // Continue inside the open panel saves and advances the same way.
    fireEvent.click(document.querySelector("[data-supply-picker-toggle]") as HTMLElement);
    fireEvent.click(document.querySelector("[data-supply-picker-continue]") as HTMLElement);
    const saved = onFinish.mock.calls[0]![0] as LaunchpadAnswer & { topSeller: string; restockPicked?: string[] };
    expect(saved.topSeller).toBe("Lemonade");
    expect([...(saved.restockPicked ?? [])].sort()).toEqual(["Earring backs", "Keyrings", "Polymer clay"]);
  });

  it("groups every kit ongoing supply under a material category", () => {
    const groups = kitRestockSupplyGroups(floors, undefined, keys, stock.stockTake!.supplyCategories, stock.stockTake!.otherSupplyCategoryLabel);
    expect(groups.flatMap((g) => g.supplies.map((s) => s.label))).toHaveLength(8);
    expect(groups.some((g) => g.label === stock.stockTake!.otherSupplyCategoryLabel)).toBe(false);
  });
});

describe("Check your sales total: simplified two-figure summary", () => {
  const base = { "l1-offer": offer, "l5-product-sales-log": logWith() };
  const fill = (start: string, jar: string) => {
    fireEvent.change(document.querySelector("#ps-cash-start") as HTMLInputElement, { target: { value: start } });
    fireEvent.change(document.querySelector("#ps-cash-jar") as HTMLInputElement, { target: { value: jar } });
  };

  it("shows only Money you have and Sales you logged, in the same size", () => {
    render(<ProductSalesFlow screen={cash} answers={base} floors={floors} onExit={() => {}} onFinish={() => {}} />);
    fill("10", "110");
    const figs = [...document.querySelectorAll("[data-cash-figure]")];
    expect(figs).toHaveLength(2);
    expect(figs[0]!.textContent).toContain("Money you have:");
    expect(figs[0]!.textContent).toContain("$100");
    expect(figs[1]!.textContent).toContain("Sales you logged:");
    expect(figs[1]!.textContent).toContain("$52");
    expect(figs[0]!.className).toBe(figs[1]!.className);
    expect(screen.queryByText(/Digital payments received/)).toBeNull();
    expect(screen.queryByText(/Cash from sales/)).toBeNull();
    expect((document.querySelector("[data-cash-inputs]") as HTMLElement).className).toContain("items-end");
  });

  it("says which way it is off and offers Edit Log your sales, which jumps to that bronze", () => {
    const onOpenBronze = vi.fn();
    render(<ProductSalesFlow screen={cash} answers={base} floors={floors} onExit={() => {}} onFinish={() => {}} onOpenBronze={onOpenBronze} />);
    fill("10", "145");
    expect((document.querySelector("[data-cash-match] p") as HTMLElement).textContent).toBe("You have $83 more than you logged.");
    fill("10", "50");
    expect((document.querySelector("[data-cash-match] p") as HTMLElement).textContent).toBe("You have $12 less than you logged.");
    fireEvent.click(screen.getByRole("button", { name: "Edit Log your sales" }));
    expect(onOpenBronze).toHaveBeenCalledWith("l5-s3-b2");
    expect(window.sessionStorage.getItem("lp-venture-test:edit-sales-log")).toBe("1");
  });

  it("confirms a match in one line with no edit button", () => {
    render(<ProductSalesFlow screen={cash} answers={base} floors={floors} onExit={() => {}} onFinish={() => {}} onOpenBronze={() => {}} />);
    fill("10", "62");
    expect((document.querySelector("[data-cash-match]") as HTMLElement).textContent).toBe("Your money matches what you logged.");
    expect(document.querySelector("[data-cash-edit-sales-log]")).toBeNull();
  });
});
