// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CommunityChallengesPanel } from "@/components/community/community-challenges-panel";
import { COMING_SOON_LINE } from "@/constants/coming-soon";
import { copyMatrix } from "@/constants/copyMatrix";
import {
  resetHubIntroQueue,
  setHubIntroPending,
} from "@/lib/dashboard/intro-queue";
import { LAYER_ROOT_IDS } from "@/lib/ui/layers";

beforeEach(() => {
  resetHubIntroQueue();
  const root = document.createElement("div");
  root.id = LAYER_ROOT_IDS.modal;
  document.body.appendChild(root);
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  localStorage.clear();
  sessionStorage.clear();
  resetHubIntroQueue();
});

describe("CommunityChallengesPanel", () => {
  it("opens the Coming soon overlay as soon as Community is entered", async () => {
    render(
      <CommunityChallengesPanel access={{ audience: "home", enabled: false }} />,
    );

    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain(COMING_SOON_LINE);
    expect(dialog.textContent).toContain(
      copyMatrix.dashboard.vault.budget.premiumComingSoonDismiss,
    );
    expect(dialog.textContent).not.toMatch(/beta/i);
    expect(dialog.className).toContain("bg-[#031F82]/45");
    expect(screen.getByText("Ask your parent to turn it on.")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/account manager/i);
  });

  it("dismisses the overlay from Keep exploring", async () => {
    render(
      <CommunityChallengesPanel access={{ audience: "home", enabled: false }} />,
    );

    await screen.findByRole("dialog");
    fireEvent.click(
      screen.getByRole("button", {
        name: copyMatrix.dashboard.vault.budget.premiumComingSoonDismiss,
      }),
    );

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(screen.getByRole("heading", { name: "Community" })).toBeTruthy();
  });

  it("waits for the Community first-visit intro before opening Coming soon", async () => {
    setHubIntroPending("community", true);
    render(
      <CommunityChallengesPanel access={{ audience: "home", enabled: false }} />,
    );

    expect(screen.queryByRole("dialog")).toBeNull();

    setHubIntroPending("community", false);

    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain(COMING_SOON_LINE);
  });
});
