// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CommunityMilestonesSection } from "@/components/community/community-milestones-section";
import { COMMUNITY_MILESTONE_TOTAL, evaluateCommunityMilestones } from "@/lib/community/milestones";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  localStorage.clear();
});

describe("Community milestones", () => {
  it("shows the learner's own progress and no fabricated people counts", async () => {
    const rows = evaluateCommunityMilestones();
    expect(rows).toHaveLength(COMMUNITY_MILESTONE_TOTAL);
    expect(rows.every((row) => !("achieverCount" in row))).toBe(true);

    render(<CommunityMilestonesSection />);
    const achieved = rows.filter((row) => row.achieved).length;
    const toggle = screen.getByRole("button", { name: /achieved/ });
    expect(toggle.textContent).toContain(`${achieved}/${COMMUNITY_MILESTONE_TOTAL} achieved`);
    fireEvent.click(toggle);

    expect(await screen.findByText("First lesson")).toBeTruthy();
    expect(screen.getByText("Saved $50")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/people/i);
    expect(document.body.textContent).not.toMatch(/4,827|4,113|4827|4113/);

    const firstSession = rows.find((row) => row.id === "first-session")!;
    expect(
      screen.getByRole("listitem", {
        name: `First session complete. ${firstSession.achieved ? "Achieved" : "Not achieved"}`,
      }),
    ).toBeTruthy();
    expect(screen.getByRole("listitem", { name: "Opened Launchpad. Not achieved" })).toBeTruthy();
    const labels = screen.getAllByRole("listitem").map((item) => item.getAttribute("aria-label") ?? "");
    expect(labels.some((label) => label.includes(" - "))).toBe(false);
  });
});