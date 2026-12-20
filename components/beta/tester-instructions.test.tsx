// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BetaStartPage, { metadata } from "@/app/beta/start/page";
import {
  TESTER_HELP_SENTENCE,
  TESTER_PRIVACY_SENTENCE,
  textOf,
  testerScreen,
} from "@/lib/beta/start-copy";

vi.mock("next/navigation", () => ({
  usePathname: () => "/beta/start",
}));

vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt?: string; src?: string }) => (
    <span data-src={typeof src === "string" ? src : ""} aria-label={alt || undefined} />
  ),
}));

const original = window.location.href;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", original);
});

function paragraph(text: string) {
  const match = screen.getAllByText((_, element) => {
    return element?.tagName === "P" && element.textContent === text;
  });
  expect(match.length).toBeGreaterThan(0);
}

function expectHash(hash: string) {
  expect(window.location.hash).toBe(hash);
  expect(window.location.search).toBe("");
}

function expectBetaTermsLink() {
  const link = screen.getByRole("link", { name: "Beta Terms" });
  expect(link.getAttribute("href")).toBe("/beta/terms");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toContain("noopener");
  expect(link.closest("p")?.className).toContain("text-base");
}

function expectInlineBetaTermsLink() {
  const link = screen.getByRole("link", { name: "Beta Terms" });
  expect(link.getAttribute("href")).toBe("/beta/terms");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toContain("noopener");
  const privacy = screen.getByRole("link", { name: "Privacy Policy" });
  expect(link.closest("p")).toBe(privacy.closest("p"));
  expect(link.closest("p")?.textContent).toBe(
    `${TESTER_PRIVACY_SENTENCE} Privacy Policy · Beta Terms`,
  );
  expect(link.closest("p")?.className).not.toContain("text-base");
  expect(link.parentElement?.className).toContain("whitespace-nowrap");
  expect(privacy.parentElement).toBe(link.parentElement);
}

function expectInstructionCopyOmitsBeta() {
  const text = (document.body.textContent ?? "").replaceAll("Beta Terms", "");
  expect(text).not.toMatch(/beta/i);
}

describe("tester instructions page", () => {
  it("sets the tab title and asks search engines not to index", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.title).toEqual({
      absolute: "Tester instructions | NextGenAchiever$",
    });
    const title = metadata.title;
    const absolute = title && typeof title === "object" && "absolute" in title ? title.absolute : "";
    expect(absolute).not.toMatch(/beta/i);
    expect(metadata.description).not.toMatch(/beta/i);
  });

  it("shows the locked welcome, then Next, Back, and Skip without the word Beta", () => {
    window.history.replaceState(null, "", "/beta/start#email=parent%40example.com");
    render(<BetaStartPage />);

    expect(screen.getByRole("heading", { name: "Welcome" })).toBeTruthy();
    expect(document.querySelector("[data-src*='penny-master-512']")).toBeTruthy();
    const welcome = testerScreen(1);
    if (welcome.kind !== "paragraphs") throw new Error("screen 1");
    paragraph(textOf(welcome.paragraphs[0]));
    paragraph(textOf(welcome.paragraphs[1]));
    expect(screen.getByRole("progressbar", { name: "Step 1 of 4" }).getAttribute("aria-valuenow")).toBe("1");
    expect(screen.getByText("1 of 4")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Step 1 of 4, Welcome");
    expect(screen.getByRole("button", { name: "Skip to Start here" }).className).toContain("whitespace-nowrap");
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Start here" })).toBeNull();
    expectBetaTermsLink();
    expectInstructionCopyOmitsBeta();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "How to get started" })).toBeTruthy();
    expect(document.querySelector("[data-src*='penny-pointing-512']")).toBeTruthy();
    const started = testerScreen(2);
    if (started.kind !== "steps") throw new Error("screen 2");
    paragraph(textOf(started.steps[0].parts));
    paragraph(textOf(started.steps[1].parts));
    expect(screen.getByRole("progressbar", { name: "Step 2 of 4" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
    expectHash("#email=parent%40example.com");
    expectBetaTermsLink();
    expectInstructionCopyOmitsBeta();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "How to share feedback" })).toBeTruthy();
    expect(document.querySelector("[data-src*='penny-thinking-512']")).toBeTruthy();
    const feedback = testerScreen(3);
    if (feedback.kind !== "paragraphs") throw new Error("screen 3");
    paragraph(textOf(feedback.paragraphs[0]));
    paragraph(textOf(feedback.paragraphs[1]));
    const submitted = screen.getByText('"Your feedback has been submitted."');
    expect(submitted.className).toContain("bg-[#E8F6FC]");
    expectHash("#email=parent%40example.com");
    expectBetaTermsLink();
    expectInstructionCopyOmitsBeta();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "What to try" })).toBeTruthy();
    expect(document.querySelector("[data-src*='penny-protip-512']")).toBeTruthy();
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(4);
    expect(rows.map((row) => row.querySelector("p")?.textContent)).toEqual([
      "Try a couple of lessons in the Academy.",
      "Open the business Launchpad and try a few screens and interactions there.",
      "Play with moving money inside the Vault.",
      "Explore freely and flag any bugs or dead ends you find.",
    ]);
    for (const row of rows) {
      const icon = row.querySelector("svg");
      expect(icon?.getAttribute("aria-hidden")).toBe("true");
      expect(icon?.getAttribute("class")).toContain("size-[26px]");
      const badge = row.querySelector("span[aria-hidden='true']");
      expect(badge?.className).toContain("bg-[#E8F6FC]");
      expect(badge?.className).toContain("text-[#1E3A5F]");
      expect(badge?.className).toContain("[--tab-icon-fill:#BDE9FB]");
    }
    paragraph(TESTER_HELP_SENTENCE);
    expect(screen.getByRole("link", { name: "info@nextgenachievers.com" }).getAttribute("href")).toBe(
      "mailto:info@nextgenachievers.com",
    );
    paragraph(`${TESTER_PRIVACY_SENTENCE} Privacy Policy · Beta Terms`);
    const privacy = screen.getByRole("link", { name: "Privacy Policy" });
    expect(privacy.getAttribute("href")).toBe("https://nextgenachievers.com/privacy");
    expect(privacy.getAttribute("target")).toBe("_blank");
    expect(privacy.getAttribute("rel")).toContain("noopener");
    const start = screen.getByRole("link", { name: "Start here" });
    expect(start.getAttribute("href")).toBe("/onboarding/start?beta=1#email=parent%40example.com");
    const startUrl = new URL(start.getAttribute("href") ?? "", "http://localhost");
    expect(startUrl.searchParams.get("beta")).toBe("1");
    expect(startUrl.searchParams.get("email")).toBeNull();
    expect(start.className).toContain("rounded-full");
    expect(start.className).toContain("bg-[#FFA503]");
    expect(start.className).not.toMatch(/\bborder\b/);
    expectHash("#email=parent%40example.com");
    expect(document.body.textContent).not.toContain("parent@example.com");
    expectInlineBetaTermsLink();
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Start here" })).toBeTruthy();
    expectInstructionCopyOmitsBeta();
  });

  it("jumps Skip to screen 4 and browser Back returns without touching the hash", async () => {
    window.history.replaceState(null, "", "/beta/start#email=parent+beta%40example.com");
    render(<BetaStartPage />);

    fireEvent.click(screen.getByRole("button", { name: "Skip to Start here" }));
    expect(screen.getByRole("heading", { name: "What to try" })).toBeTruthy();
    expectInlineBetaTermsLink();
    expect(screen.getByRole("link", { name: "Start here" }).getAttribute("href")).toBe(
      "/onboarding/start?beta=1#email=parent%2Bbeta%40example.com",
    );
    expectHash("#email=parent+beta%40example.com");

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Welcome" })).toBeTruthy();
    });
    expectHash("#email=parent+beta%40example.com");
    expect(screen.queryByRole("link", { name: "Start here" })).toBeNull();
  });

  it("moves Back through each screen and keeps a clean link when the hash has no email", async () => {
    window.history.replaceState(null, "", "/beta/start");
    render(<BetaStartPage />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "How to share feedback" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "How to get started" })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Welcome" })).toBeTruthy();
    });
    expect(window.location.hash).toBe("");
    expect(window.location.pathname.endsWith("/beta/start")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Skip to Start here" }));
    expect(screen.getByRole("link", { name: "Start here" }).getAttribute("href")).toBe(
      "/onboarding/start?beta=1",
    );
  });
});
