// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/image", () => ({
  default: () => <span />,
}));

import { CohortTrackPicker } from "@/components/onboarding/cohort-track-picker";

afterEach(() => {
  cleanup();
});

describe("CohortTrackPicker", () => {
  it("asks a parent to match the path to their child's age", () => {
    render(<CohortTrackPicker />);
    expect(
      screen.getByRole("heading", { name: "Pick the path that matches your child's age." }),
    ).toBeTruthy();
  });
});
