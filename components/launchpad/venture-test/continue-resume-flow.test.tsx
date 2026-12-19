// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VentureFlow } from "@/components/launchpad/venture-test/venture-flow";
import { copyMatrix } from "@/constants/copyMatrix";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import type { LaunchpadVentureView } from "@/lib/launchpad/content/venture-view";
import { PARENT_APPROVAL_GATED_BRONZE_ID } from "@/lib/launchpad/parent-approval/config";
import { loadLaunchpadApprovalGate } from "@/lib/launchpad/parent-approval/server";
import { LAYER_ROOT_IDS } from "@/lib/ui/layers";
import {
  markVentureTestOnboardingSeen,
  saveVentureTestProgress,
} from "@/lib/launchpad/venture-test/venture-test-storage";

vi.mock("@/lib/usage/record-usage-event", () => ({ recordUsageEvent: vi.fn() }));
vi.mock("@/lib/launchpad/learner-db/save", () => ({
  hydrateLaunchpadLearnerProgress: vi.fn(async () => null),
  noteAnswerStamps: vi.fn(),
  scheduleLaunchpadLearnerSave: vi.fn(),
}));
vi.mock("@/lib/launchpad/parent-approval/server", () => ({
  loadLaunchpadApprovalGate: vi.fn(async () => {
    throw new Error("approval-gate-unavailable");
  }),
  requestLaunchpadParentApproval: vi.fn(async () => {
    throw new Error("approval-request-failed");
  }),
}));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("lp-venture-test:workbook-intro-seen", "1");
  const root = document.createElement("div");
  root.id = LAYER_ROOT_IDS.modal;
  document.body.appendChild(root);
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  vi.mocked(loadLaunchpadApprovalGate).mockClear();
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

const dog = launchpadTestVentureSeed("dog-walking");
const lawn = launchpadTestVentureSeed("lawn-mowing");

function view(payload: typeof dog): LaunchpadVentureView {
  return { ok: true, payload, versionId: "seed", contentHash: "seed", source: "seed" };
}

function taskIdsThroughBronze(floors: typeof dog.floors, bronzeId: string): string[] {
  const ids: string[] = [];
  for (const floor of floors) {
    for (const silver of floor.silvers) {
      for (const bronze of silver.bronzes) {
        ids.push(...bronze.tasks.map((task) => task.id));
        if (bronze.id === bronzeId) return ids;
      }
    }
  }
  throw new Error(`Unknown bronze ${bronzeId}`);
}

function readyForTellPeople(): string[] {
  const throughL3 = dog.floors
    .filter((floor) => floor.level <= 3)
    .flatMap((floor) => floor.silvers.flatMap((silver) => silver.bronzes.flatMap((bronze) => bronze.tasks.map((task) => task.id))));
  const marketing = dog.floors.find((floor) => floor.level === 4)!.silvers.find((silver) => silver.id === "l4-s1")!;
  const earlier = marketing.bronzes
    .filter((bronze) => bronze.id === "l4-s1-b1" || bronze.id === "l4-s1-b2")
    .flatMap((bronze) => bronze.tasks.map((task) => task.id));
  return [...throughL3, ...earlier];
}

function renderHome(ventures: Record<string, LaunchpadVentureView>, live = false) {
  return render(
    <VentureFlow
      live={live}
      initialVentureId={null}
      ventureTitles={{ "dog-walking": "Dog walking", "lawn-mowing": "Yard Maintenance" }}
      ventures={ventures}
      reset={false}
    />,
  );
}

describe("Launchpad home Continue deep-link", () => {
  it("opens the next incomplete bronze instead of the building overview", async () => {
    saveVentureTestProgress("dog-walking", {
      completedTaskIds: taskIdsThroughBronze(dog.floors, "l1-s1-b1"),
    });
    markVentureTestOnboardingSeen("dog-walking");
    renderHome({ "dog-walking": view(dog) });
    fireEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(screen.queryByRole("button", { name: "Go to Level 1" })).toBeNull();
    expect(screen.getByRole("heading", { name: /Find the why/ })).toBeTruthy();
  });

  it("resumes the mid-step page stored on that kit", async () => {
    saveVentureTestProgress("dog-walking", {
      completedTaskIds: taskIdsThroughBronze(dog.floors, "l1-s1-b3"),
      resume: { bronzeId: "l1-s2-b1", taskIndex: 0, page: 1 },
    });
    markVentureTestOnboardingSeen("dog-walking");
    renderHome({ "dog-walking": view(dog) });
    fireEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(screen.getByText(/Goal 2 of/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Go to Level 1" })).toBeNull();
  });

  it("resumes each starter kit independently after switching kits", async () => {
    saveVentureTestProgress("dog-walking", {
      completedTaskIds: taskIdsThroughBronze(dog.floors, "l1-s1-b1"),
      resume: { bronzeId: "l1-s1-b2", taskIndex: 0 },
    });
    markVentureTestOnboardingSeen("dog-walking");
    saveVentureTestProgress("lawn-mowing", {
      completedTaskIds: taskIdsThroughBronze(lawn.floors, "l1-s1-b2"),
      resume: { bronzeId: "l1-s1-b3", taskIndex: 0 },
    });
    markVentureTestOnboardingSeen("lawn-mowing");
    renderHome({ "dog-walking": view(dog), "lawn-mowing": view(lawn) });
    const lawnTile = await screen.findByRole("button", { name: "Yard Maintenance. Open" });
    expect(lawnTile).toBeTruthy();
    fireEvent.click(document.querySelector('[data-in-progress="lawn-mowing"]')!.querySelector("[data-continue-button]")!);
    expect(screen.getByRole("heading", { name: /Know your impact/ })).toBeTruthy();
    cleanup();
    renderHome({ "dog-walking": view(dog), "lawn-mowing": view(lawn) });
    fireEvent.click(document.querySelector('[data-in-progress="dog-walking"]')!.querySelector("[data-continue-button]")!);
    expect(screen.getByRole("heading", { name: /Find the why/ })).toBeTruthy();
  });

  it("falls back to the building when the kit is complete", async () => {
    saveVentureTestProgress("dog-walking", {
      completedTaskIds: dog.floors.flatMap((floor) =>
        floor.silvers.flatMap((silver) => silver.bronzes.flatMap((bronze) => bronze.tasks.map((task) => task.id))),
      ),
      complete: true,
    });
    markVentureTestOnboardingSeen("dog-walking");
    renderHome({ "dog-walking": view(dog) });
    fireEvent.click(document.querySelector("[data-reopen-business]")!);
    expect(screen.getByRole("button", { name: "Go to the rooftop" })).toBeTruthy();
  });

  it("opens the Level 4 parent-approval door so the hard stop still runs", async () => {
    saveVentureTestProgress("dog-walking", {
      completedTaskIds: readyForTellPeople(),
      resume: { bronzeId: PARENT_APPROVAL_GATED_BRONZE_ID, taskIndex: 0 },
    });
    markVentureTestOnboardingSeen("dog-walking");
    renderHome({ "dog-walking": view(dog) }, true);
    fireEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(await screen.findByText(copyMatrix.launchpadParentApproval.learner.errorBody)).toBeTruthy();
    expect(loadLaunchpadApprovalGate).toHaveBeenCalledWith("dog-walking");
    expect(screen.queryByRole("button", { name: "Go to Level 4" })).toBeNull();
  });
});
