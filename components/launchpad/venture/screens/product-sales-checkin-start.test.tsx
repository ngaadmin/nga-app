// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fillServiceTemplate, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import type { LaunchpadFloor, LaunchpadProductSalesScreen } from "@/lib/launchpad/content/types";
import { ProductSalesFlow } from "@/components/launchpad/venture/screens/product-sales-flow";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const template = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/service-template.json"), "utf8")) as ServiceTemplate;
const hjKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/handmade-jewelry.kit.json"), "utf8")) as LaunchpadKit;
const { payload: hj } = fillServiceTemplate(template, hjKit);
const floors = hj.floors as unknown as LaunchpadFloor[];
const checkin = floors
  .flatMap((f) => f.silvers.flatMap((s) => s.bronzes.flatMap((b) => b.tasks.flatMap((t) => t.screens))))
  .find((sc) => sc.type === "product-sales" && sc.step === "send-off-checkin") as LaunchpadProductSalesScreen;

afterEach(cleanup);

describe("Level 5 product: Go make your sales opens on Section 1 of 2", () => {
  it("opens on the send-off even when a saved check-in exists, and keeps the saved pick on Section 2", () => {
    const savedId = checkin.checkIn!.options[1]!.id;
    const savedLabel = checkin.checkIn!.options[1]!.label;
    render(
      <ProductSalesFlow
        screen={checkin}
        answers={{ [checkin.answerKey]: { kind: "selection", version: 1, selected: [savedId] } }}
        floors={floors}
        onExit={() => {}}
        onFinish={() => {}}
      />,
    );
    expect(screen.getByText("Section 1 of 2")).toBeTruthy();
    expect(screen.queryByText(checkin.checkIn!.prompt)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: checkin.sendOff!.buttonLabel }));
    expect(screen.getByText("Section 2 of 2")).toBeTruthy();
    expect(screen.getByRole("button", { name: savedLabel }).getAttribute("aria-pressed")).toBe("true");
  });

  it("opens on Section 1 of 2 on a first visit", () => {
    render(<ProductSalesFlow screen={checkin} floors={floors} onExit={() => {}} onFinish={() => {}} />);
    expect(screen.getByText("Section 1 of 2")).toBeTruthy();
  });
});
