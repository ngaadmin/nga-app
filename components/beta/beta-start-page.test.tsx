// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BetaStartPage, { metadata } from "@/app/beta/start/page";
import { BETA_START_COPY } from "@/lib/beta/start-copy";

vi.mock("next/navigation", () => ({
  usePathname: () => "/beta/start",
}));

vi.mock("next/image", () => ({
  default: () => null,
}));

const original = window.location.href;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", original);
});

describe("BetaStartPage", () => {
  it("tells search engines not to index the placeholder", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.title).toEqual({ absolute: "Beta | NextGenAchiever$" });
  });

  it("shows the welcome and two Start here links that forward #email=", () => {
    window.history.replaceState(
      null,
      "",
      "/beta/start#email=parent+beta%40example.com",
    );
    render(<BetaStartPage />);

    expect(screen.getByRole("heading", { name: BETA_START_COPY.title })).toBeTruthy();
    expect(screen.getByText(BETA_START_COPY.body)).toBeTruthy();
    expect(screen.getByRole("link", { name: BETA_START_COPY.contactEmail }).getAttribute("href")).toBe(
      "mailto:info@nextgenachievers.com",
    );

    const starts = screen.getAllByRole("link", { name: "Start here" });
    expect(starts).toHaveLength(2);
    for (const link of starts) {
      expect(link.getAttribute("href")).toBe(
        "/onboarding/start#email=parent%2Bbeta%40example.com",
      );
      expect(link.getAttribute("href")?.includes("?")).toBe(false);
    }
    expect(document.body.textContent).not.toContain("parent+beta@example.com");
  });
});
