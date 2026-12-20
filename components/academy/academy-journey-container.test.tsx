// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AcademyJourneyContainer } from "@/components/academy/academy-journey-container";
import {
  completeAcademyMilestone,
  defaultAcademyMilestones,
  saveAcademyMilestones,
} from "@/lib/dashboard/academy-progress-storage";
import { ACADEMY_TESTING_COMPLETE_SEEN_KEY } from "@/lib/dashboard/academy-testing-cutoff";
import { copyMatrix } from "@/constants/copyMatrix";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    prefetch: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock("next/image", () => ({
  default: (props: { alt?: string }) => {
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={props.alt ?? ""} />;
  },
}));

vi.mock("@/components/parent-email/parent-email-reach", () => ({
  ParentEmailReach: () => null,
}));

vi.mock("@/lib/academy/lessons/hooks/use-lesson-cohort", () => ({
  useLessonMasteryCohort: () => "explorer",
}));

function completeThrough(lastLesson: number) {
  let milestones = defaultAcademyMilestones();
  for (let id = 1; id <= lastLesson; id += 1) {
    milestones = completeAcademyMilestone(id, milestones);
  }
  saveAcademyMilestones(milestones);
}

beforeEach(() => {
  const root = document.createElement("div");
  root.id = "modal-root";
  document.body.appendChild(root);
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  window.localStorage.removeItem(ACADEMY_TESTING_COMPLETE_SEEN_KEY);
});

describe("Academy hub after Module 1 lessons", () => {
  it("does not open the end-of-testing popup after Lesson 6", async () => {
    completeThrough(6);
    render(<AcademyJourneyContainer />);

    await waitFor(() => {
      expect(screen.getByLabelText("Academy journey map")).toBeTruthy();
    });
    await new Promise((resolve) => window.setTimeout(resolve, 120));

    expect(
      screen.queryByText(copyMatrix.dashboard.academy.testingComplete.heading),
    ).toBeNull();
    expect(screen.queryByText(/Module 2/i)).toBeNull();
    expect(screen.queryByText(/Start making money/i)).toBeTruthy();
  });

  it("opens the thank-you popup after all 9 Module 1 lessons, with Module 2 locked", async () => {
    completeThrough(9);
    render(<AcademyJourneyContainer />);

    await waitFor(() => {
      expect(
        screen.getByText(copyMatrix.dashboard.academy.testingComplete.heading),
      ).toBeTruthy();
    });

    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain(
      copyMatrix.dashboard.academy.testingComplete.body,
    );
    expect(dialog.textContent).not.toMatch(/beta/i);
    expect(dialog.textContent).not.toMatch(/Module 2/i);
    expect(
      screen.getByRole("button", { name: /Module 2: Start making money/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Module 2:.*Locked/i }),
    ).toBeTruthy();
  });
});
