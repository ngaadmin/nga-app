// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VentureFlow } from "@/components/launchpad/venture-test/venture-flow";
import { copyMatrix } from "@/constants/copyMatrix";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import type { LaunchpadVentureView } from "@/lib/launchpad/content/venture-view";
import { TELL_QUESTION } from "@/lib/launchpad/content/sales/copy";
import {
  hydrateLaunchpadLearnerProgress,
  noteAnswerStamps,
  scheduleLaunchpadLearnerSave,
} from "@/lib/launchpad/learner-db/save";
import { loadLaunchpadApprovalGate } from "@/lib/launchpad/parent-approval/server";
import { LAYER_ROOT_IDS } from "@/lib/ui/layers";
import { recordUsageEvent } from "@/lib/usage/record-usage-event";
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
  const root = document.createElement("div");
  root.id = LAYER_ROOT_IDS.modal;
  document.body.appendChild(root);
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  vi.mocked(recordUsageEvent).mockClear();
  vi.mocked(hydrateLaunchpadLearnerProgress).mockClear();
  vi.mocked(noteAnswerStamps).mockClear();
  vi.mocked(scheduleLaunchpadLearnerSave).mockClear();
  vi.mocked(loadLaunchpadApprovalGate).mockClear();
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

const payload = launchpadTestVentureSeed("dog-walking");
const content: LaunchpadVentureView = {
  ok: true,
  payload,
  versionId: "version-1",
  contentHash: "hash-1",
  source: "current",
};
const titles = { "dog-walking": "Dog walking" };
const LEARNER_KEY = "lp-venture-test:v1:dog-walking";
const PARENT_ONBOARDING_KEY = "lp-venture-test:v1:parent:dog-walking:onboarding-seen";

function taskIdsThrough(level: number): string[] {
  return payload.floors
    .filter((floor) => floor.level <= level)
    .flatMap((floor) => floor.silvers.flatMap((silver) => silver.bronzes.flatMap((bronze) => bronze.tasks.map((task) => task.id))));
}

/** Levels 1 to 3, plus the two Sales doors before the parent-approval door. */
function readyForTellPeople(): string[] {
  const sales = payload.floors.find((floor) => floor.level === 4)!;
  const marketing = sales.silvers.find((silver) => silver.id === "l4-s1")!;
  const earlier = marketing.bronzes
    .filter((bronze) => bronze.id === "l4-s1-b1" || bronze.id === "l4-s1-b2")
    .flatMap((bronze) => bronze.tasks.map((task) => task.id));
  return [...taskIdsThrough(3), ...earlier];
}

function renderParent() {
  return render(
    <VentureFlow
      live
      guest={false}
      parentExplore
      initialVentureId={null}
      ventureTitles={titles}
      ventures={{ "dog-walking": content }}
      reset={false}
    />,
  );
}

function renderLearner() {
  return render(
    <VentureFlow
      live
      guest={false}
      parentExplore={false}
      initialVentureId={null}
      ventureTitles={titles}
      ventures={{ "dog-walking": content }}
      reset={false}
    />,
  );
}

async function openTellPeople() {
  fireEvent.click(await screen.findByRole("button", { name: "Dog walking. Open" }));
  fireEvent.click(screen.getByRole("button", { name: "Go to Level 4" }));
  fireEvent.click(screen.getByRole("button", { name: /Marketing your business/ }));
  fireEvent.click(screen.getByRole("button", { name: /Tell people about it/ }));
}

describe("a signed-in parent explores Launchpad", () => {
  it("uses the real shop front and keeps play off the learner save", async () => {
    saveVentureTestProgress("dog-walking", { completedTaskIds: ["learner-task"] });
    markVentureTestOnboardingSeen("dog-walking");
    renderParent();
    expect(await screen.findByRole("button", { name: "Dog walking. Open" })).toBeTruthy();
    expect(screen.getByText("No ventures in progress yet.")).toBeTruthy();
    expect(screen.queryByText("Coming soon")).toBeNull();
    expect(screen.queryByText(/Launchpad is still being built/)).toBeNull();
    expect(recordUsageEvent).toHaveBeenCalledWith("launchpad_visit");
    expect(hydrateLaunchpadLearnerProgress).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Dog walking. Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Start building" }));
    expect(scheduleLaunchpadLearnerSave).not.toHaveBeenCalled();
    expect(noteAnswerStamps).not.toHaveBeenCalled();
    expect(hydrateLaunchpadLearnerProgress).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(LEARNER_KEY) ?? "{}").completedTaskIds).toEqual(["learner-task"]);
    expect(localStorage.getItem(PARENT_ONBOARDING_KEY)).toBe("1");
    expect(localStorage.getItem("lp-venture-test:v1:parent:dog-walking")).toBeTruthy();
  });

  it("walks into Level 4 without the guest account prompt or the learner approval stop", async () => {
    saveVentureTestProgress("dog-walking", { completedTaskIds: readyForTellPeople() }, "parent");
    markVentureTestOnboardingSeen("dog-walking", "parent");
    renderParent();
    await openTellPeople();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(copyMatrix.dashboard.launchpad.guestExplore.heading)).toBeNull();
    expect(await screen.findByText(TELL_QUESTION)).toBeTruthy();
    expect(screen.queryByText(copyMatrix.launchpadParentApproval.learner.title)).toBeNull();
    expect(loadLaunchpadApprovalGate).not.toHaveBeenCalled();
    expect(scheduleLaunchpadLearnerSave).not.toHaveBeenCalled();
  });
});

describe("a signed-in learner still stops for parent approval", () => {
  it("asks the server at Tell people about it and does not open the task when the check fails", async () => {
    saveVentureTestProgress("dog-walking", { completedTaskIds: readyForTellPeople() });
    markVentureTestOnboardingSeen("dog-walking");
    renderLearner();
    await openTellPeople();
    expect(await screen.findByText(copyMatrix.launchpadParentApproval.learner.errorBody)).toBeTruthy();
    expect(screen.queryByText(TELL_QUESTION)).toBeNull();
    expect(loadLaunchpadApprovalGate).toHaveBeenCalledWith("dog-walking");
    expect(hydrateLaunchpadLearnerProgress).toHaveBeenCalled();
  });
});
