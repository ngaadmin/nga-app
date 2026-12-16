// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VentureFlow } from "@/components/launchpad/venture-test/venture-flow";
import { copyMatrix } from "@/constants/copyMatrix";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import type { LaunchpadVentureView } from "@/lib/launchpad/content/venture-view";
import { GUEST_SAVE_SIGN_UP_HREF } from "@/lib/onboarding/guest-save-prompt";
import { LAYER_ROOT_IDS } from "@/lib/ui/layers";
import { recordUsageEvent } from "@/lib/usage/record-usage-event";
import {
  markVentureTestOnboardingSeen,
  saveVentureTestProgress,
} from "@/lib/launchpad/venture-test/venture-test-storage";

vi.mock("@/lib/usage/record-usage-event", () => ({ recordUsageEvent: vi.fn() }));

beforeEach(() => {
  localStorage.clear();
  const root = document.createElement("div");
  root.id = LAYER_ROOT_IDS.modal;
  document.body.appendChild(root);
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  vi.mocked(recordUsageEvent).mockClear();
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

const payload = launchpadTestVentureSeed("dog-walking");
const content: LaunchpadVentureView = { ok: true, payload, versionId: "version-1", contentHash: "hash-1", source: "current" };
const titles = { "dog-walking": "Dog walking" };
const copy = copyMatrix.dashboard.launchpad.guestExplore;

function taskIdsThrough(level: number): string[] {
  return payload.floors
    .filter((floor) => floor.level <= level)
    .flatMap((floor) => floor.silvers.flatMap((silver) => silver.bronzes.flatMap((bronze) => bronze.tasks.map((task) => task.id))));
}

function saveThrough(level: number) {
  saveVentureTestProgress("dog-walking", { completedTaskIds: taskIdsThrough(level) });
  markVentureTestOnboardingSeen("dog-walking");
}

function allTaskIds(): string[] {
  return payload.floors.flatMap((floor) =>
    floor.silvers.flatMap((silver) => silver.bronzes.flatMap((bronze) => bronze.tasks.map((task) => task.id))),
  );
}

function renderFlow(guest: boolean) {
  return render(
    <VentureFlow live guest={guest} initialVentureId={null} ventureTitles={titles} ventures={{ "dog-walking": content }} reset={false} />,
  );
}

describe("guest exploring the Launchpad", () => {
  it("shows the full shop front with only Dog walking open and records no learner visit", async () => {
    renderFlow(true);
    const open = await screen.findAllByRole("button", { name: /\. Open$/ });
    expect(open.map((b) => b.getAttribute("aria-label"))).toEqual(["Dog walking. Open"]);
    expect(screen.getAllByRole("button", { name: /\. Locked$/ }).length).toBeGreaterThan(1);
    expect(recordUsageEvent).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens Dog walking and Level 1 with no prompt", async () => {
    renderFlow(true);
    fireEvent.click(await screen.findByRole("button", { name: "Dog walking. Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Start building" }));
    fireEvent.click(screen.getByRole("button", { name: "Go to Level 1" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("[data-launchpad-frame]")).toBeTruthy();
  });

  it("lets a guest enter Level 2 and asks for an account at Level 3", async () => {
    saveThrough(1);
    renderFlow(true);
    fireEvent.click(await screen.findByRole("button", { name: "Dog walking. Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Go to Level 2" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("#lp-corridor-title")?.textContent).toMatch(/^Level 2/);

    cleanup();
    document.body.innerHTML = "";
    const root = document.createElement("div");
    root.id = LAYER_ROOT_IDS.modal;
    document.body.appendChild(root);
    saveThrough(2);
    renderFlow(true);
    fireEvent.click(await screen.findByRole("button", { name: "Dog walking. Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Go to Level 3" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(screen.getByText(copy.heading)).toBeTruthy();
    expect(document.querySelector("#lp-corridor-title")).toBeNull();
  });

  it("does not ask for an account when a guest reviews a finished Level 1", async () => {
    saveThrough(1);
    renderFlow(true);
    fireEvent.click(await screen.findByRole("button", { name: "Dog walking. Open" }));
    fireEvent.click(screen.getByRole("button", { name: /Level 1 ·/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("#lp-corridor-title")?.textContent).toMatch(/^Level 1/);
  });

  it("asks once when the guest is back on a finished Level 2", async () => {
    saveThrough(2);
    renderFlow(true);
    fireEvent.click(await screen.findByRole("button", { name: "Dog walking. Open" }));
    fireEvent.click(screen.getByRole("button", { name: /Level 2 ·/ }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: copy.notNow }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("asks for an account at Level 3, the lift up from Level 2, Level 4, and the rooftop", async () => {
    saveThrough(2);
    renderFlow(true);
    fireEvent.click(await screen.findByRole("button", { name: "Dog walking. Open" }));
    fireEvent.click(screen.getByRole("button", { name: /Level 3 ·/ }));
    let dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain(copy.heading);
    const cta = screen.getByRole("link", { name: copy.cta });
    expect(cta.getAttribute("href")).toBe(GUEST_SAVE_SIGN_UP_HREF);
    expect(document.querySelector("#lp-corridor-title")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: copy.notNow }));

    fireEvent.click(screen.getByRole("button", { name: "Go to Level 3" }));
    dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain(copy.heading);
    expect(screen.getByRole("button", { name: "Go to Level 3" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: copy.notNow }));

    fireEvent.click(screen.getByRole("button", { name: /Level 2 ·/ }));
    fireEvent.click(await screen.findByRole("button", { name: copy.notNow }));
    fireEvent.click(screen.getByRole("button", { name: "Go to Level 3" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(document.querySelector("#lp-corridor-title")?.textContent).toMatch(/^Level 2/);
    fireEvent.click(screen.getByRole("button", { name: copy.notNow }));

    cleanup();
    document.body.innerHTML = "";
    const root = document.createElement("div");
    root.id = LAYER_ROOT_IDS.modal;
    document.body.appendChild(root);
    saveVentureTestProgress("dog-walking", { completedTaskIds: allTaskIds() });
    markVentureTestOnboardingSeen("dog-walking");
    renderFlow(true);
    fireEvent.click(await screen.findByRole("button", { name: "Dog walking. Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Go to the rooftop" }));
    expect((await screen.findByRole("dialog")).textContent).toContain(copy.heading);
    expect(screen.getByRole("button", { name: "Go to the rooftop" })).toBeTruthy();
  });
});

describe("a signed-in learner is unchanged", () => {
  it("enters Level 2 and Level 4 with no guest prompt and counts the visit", async () => {
    saveThrough(1);
    renderFlow(false);
    fireEvent.click(await screen.findByRole("button", { name: "Dog walking. Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Go to Level 2" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(copy.heading)).toBeNull();
    expect(document.querySelector("#lp-corridor-title")?.textContent).toMatch(/^Level 2/);
    expect(recordUsageEvent).toHaveBeenCalledWith("launchpad_visit");

    cleanup();
    document.body.innerHTML = "";
    const root = document.createElement("div");
    root.id = LAYER_ROOT_IDS.modal;
    document.body.appendChild(root);
    saveThrough(3);
    renderFlow(false);
    fireEvent.click(await screen.findByRole("button", { name: "Dog walking. Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Go to Level 4" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(copy.heading)).toBeNull();
    expect(document.querySelector("#lp-corridor-title")?.textContent).toMatch(/^Level 4/);
  });
});
