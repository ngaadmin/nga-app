// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LeaderboardLockedCard } from "@/components/privacy/leaderboard-locked-card";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  sessionStorage.clear();
});

describe("LeaderboardLockedCard", () => {
  it("asks a parent to turn the leaderboard on", () => {
    render(<LeaderboardLockedCard askButton />);

    expect(screen.getByText("Leaderboard is switched off")).toBeTruthy();
    expect(screen.getByText("Ask your parent to turn it on.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ask my parent" })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/account manager/i);
    expect(document.body.textContent).not.toMatch(/your your parent/i);
  });
});
