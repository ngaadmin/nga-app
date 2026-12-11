// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BetaStartLink } from "@/components/beta/beta-start-link";

const original = window.location.href;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", original);
});

describe("BetaStartLink", () => {
  it("links to /onboarding/start when the hash has no email", () => {
    window.history.replaceState(null, "", "/beta/start");
    render(<BetaStartLink />);

    const link = screen.getByRole("link", { name: "Start here" });
    expect(link.getAttribute("href")).toBe("/onboarding/start");
  });

  it("forwards #email= onto /onboarding/start and not into a query string", () => {
    window.history.replaceState(
      null,
      "",
      "/beta/start#email=parent%40example.com",
    );
    render(<BetaStartLink />);

    const href = screen.getByRole("link", { name: "Start here" }).getAttribute("href");
    expect(href).toBe("/onboarding/start#email=parent%40example.com");
    expect(href?.includes("?")).toBe(false);
    expect(document.body.textContent).not.toContain("parent@example.com");
  });

  it("drops an invalid #email= instead of forwarding it", () => {
    window.history.replaceState(null, "", "/beta/start#email=not-an-email");
    render(<BetaStartLink />);

    expect(screen.getByRole("link", { name: "Start here" }).getAttribute("href")).toBe(
      "/onboarding/start",
    );
  });
});
