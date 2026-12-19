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
const salesLog = floors
  .flatMap((f) => f.silvers.flatMap((s) => s.bronzes.flatMap((b) => b.tasks.flatMap((t) => t.screens))))
  .find((sc) => sc.type === "product-sales" && sc.step === "sales-log") as LaunchpadProductSalesScreen;
const answers = { "l1-offer": { kind: "selection" as const, version: 1 as const, selected: ["earrings", "necklace-with-pendant"] } };

afterEach(cleanup);

function setup(onFinish: (a: LaunchpadAnswer) => void = () => {}) {
  render(<ProductSalesFlow screen={salesLog} answers={answers} floors={floors} onExit={() => {}} onFinish={onFinish} />);
  return document.querySelector("[data-sales-pill-bar]") as HTMLElement;
}
const pillNames = (bar: HTMLElement) =>
  [...bar.querySelectorAll("button[aria-pressed]")].map((b) => (b.textContent || "").trim());
const productField = () => (document.querySelector("#ps-sale-product") as HTMLInputElement).value;

describe("Level 5 product: Log your sales pill bar", () => {
  it("always shows the pill bar with Add another product in it, and no standalone Remove", () => {
    const bar = setup();
    expect(bar).toBeTruthy();
    expect(pillNames(bar)).toEqual(["Earrings", "Necklace with pendant"]);
    expect(bar.textContent).toContain(salesLog.salesLog!.addAnotherLabel);
    expect(screen.queryByRole("button", { name: salesLog.salesLog!.removeLabel })).toBeNull();
    // Removing down to one product keeps the bar (and its pill) visible.
    fireEvent.click(screen.getByRole("button", { name: `${salesLog.salesLog!.removeLabel} Necklace with pendant` }));
    const barAfter = document.querySelector("[data-sales-pill-bar]") as HTMLElement;
    expect(barAfter).toBeTruthy();
    expect(pillNames(barAfter)).toEqual(["Earrings"]);
    expect(barAfter.querySelectorAll("button[aria-label^='" + salesLog.salesLog!.removeLabel + "']")).toHaveLength(0);
  });

  it("removes exactly the product whose cross is tapped, without selecting it first", () => {
    const bar = setup();
    // Earrings is the active tab; remove Necklace with pendant (not active).
    fireEvent.click(screen.getByRole("button", { name: `${salesLog.salesLog!.removeLabel} Necklace with pendant` }));
    expect(pillNames(document.querySelector("[data-sales-pill-bar]") as HTMLElement)).toEqual(["Earrings"]);
    expect(productField()).toBe("Earrings");
    // Add two, make the middle one active, remove the first: active follows the same product.
    fireEvent.click(screen.getByRole("button", { name: salesLog.salesLog!.addAnotherLabel }));
    fireEvent.change(document.querySelector("#ps-sale-product") as HTMLInputElement, { target: { value: "Rings" } });
    fireEvent.click(screen.getByRole("button", { name: salesLog.salesLog!.addAnotherLabel }));
    fireEvent.change(document.querySelector("#ps-sale-product") as HTMLInputElement, { target: { value: "Keychains" } });
    fireEvent.click(screen.getByRole("button", { name: "Rings" }));
    expect(productField()).toBe("Rings");
    fireEvent.click(screen.getByRole("button", { name: `${salesLog.salesLog!.removeLabel} Earrings` }));
    expect(pillNames(document.querySelector("[data-sales-pill-bar]") as HTMLElement)).toEqual(["Rings", "Keychains"]);
    expect(productField()).toBe("Rings");
    expect(bar).toBeTruthy();
  });

  it("accepts 0 for How many and Total paid and keeps Continue enabled", () => {
    const onFinish = vi.fn();
    setup(onFinish);
    for (const name of ["Earrings", "Necklace with pendant"]) {
      fireEvent.click(screen.getByRole("button", { name }));
      fireEvent.change(document.querySelector("#ps-sale-qty") as HTMLInputElement, { target: { value: name === "Earrings" ? "0" : "2" } });
      fireEvent.change(document.querySelector("#ps-sale-paid") as HTMLInputElement, { target: { value: name === "Earrings" ? "0" : "10" } });
    }
    const cont = screen.getByRole("button", { name: /continue/i }) as HTMLButtonElement;
    expect(cont.disabled).toBe(false);
    fireEvent.click(cont);
    expect(onFinish).toHaveBeenCalledTimes(1);
    const saved = onFinish.mock.calls[0]![0] as { rows: { product: string; qty: number; totalPaid: number }[]; totalPaid: number };
    expect(saved.rows[0]).toMatchObject({ product: "Earrings", qty: 0, totalPaid: 0 });
    expect(saved.totalPaid).toBe(10);
  });
});
