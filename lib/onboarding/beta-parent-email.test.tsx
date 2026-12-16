// @vitest-environment jsdom
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BetaStartPage from "@/app/beta/start/page";
import { clearAllAppSessionState } from "@/lib/onboarding/clear-app-session-state";
import {
  BETA_PARENT_EMAIL_STORAGE_KEY,
  clearStoredBetaParentEmail,
  planBetaParentEmailCapture,
  readStoredBetaParentEmail,
  takeBetaParentEmailPrefill,
} from "@/lib/onboarding/beta-parent-email";

const replace = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  usePathname: () => "/beta/start",
  useRouter: () => ({ replace, push: vi.fn() }),
}));

vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt?: string; src?: string }) => (
    <span data-src={typeof src === "string" ? src : ""} aria-label={alt || undefined} />
  ),
}));

import { InviteEmailCapture } from "@/components/feedback/invite-email-capture";
import { readStoredInviteEmail } from "@/lib/feedback/invite-email";
import { BetaParentEmailCapture } from "@/components/onboarding/beta-parent-email-capture";

const original = window.location.href;

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  replace.mockClear();
});

afterEach(() => {
  cleanup();
  clearStoredBetaParentEmail();
  window.history.replaceState(null, "", original);
});

describe("planBetaParentEmailCapture", () => {
  it("reads a valid email only on the guest start pages", () => {
    expect(
      planBetaParentEmailCapture({
        pathname: "/onboarding/start",
        search: "",
        hash: "#email=Parent%2Bbeta%40Example.com",
      }),
    ).toEqual({
      email: "parent+beta@example.com",
      persist: true,
      stripHash: true,
    });
    expect(
      planBetaParentEmailCapture({
        pathname: "/beta/start",
        search: "",
        hash: "#utm=1&email=p%40example.com",
      }).email,
    ).toBe("p@example.com");
  });

  it("strips an invalid email key without storing it", () => {
    expect(
      planBetaParentEmailCapture({
        pathname: "/onboarding/start",
        search: "",
        hash: "#email=nope",
      }),
    ).toEqual({ email: null, persist: false, stripHash: true });
  });

  it("leaves parent sign-up and query emails alone", () => {
    expect(
      planBetaParentEmailCapture({
        pathname: "/onboarding/sign-up",
        search: "?as=parent",
        hash: "#email=p%40example.com",
      }),
    ).toEqual({ email: null, persist: false, stripHash: false });
    expect(
      planBetaParentEmailCapture({
        pathname: "/onboarding/start",
        search: "?email=p%40example.com",
        hash: "",
      }).persist,
    ).toBe(false);
  });
});

describe("takeBetaParentEmailPrefill", () => {
  it("stores the hash, strips it, and keeps the email after guest play", () => {
    window.history.replaceState(
      null,
      "",
      "/onboarding/start#email=Parent%2Bbeta%40Example.com",
    );
    expect(takeBetaParentEmailPrefill()).toBe("parent+beta@example.com");
    expect(window.location.hash).toBe("");
    expect(window.sessionStorage.getItem(BETA_PARENT_EMAIL_STORAGE_KEY)).toBe(
      "parent+beta@example.com",
    );

    window.history.replaceState(null, "", "/dashboard/academy");
    expect(takeBetaParentEmailPrefill()).toBe("parent+beta@example.com");
    expect(readStoredBetaParentEmail()).toBe("parent+beta@example.com");
  });

  it("survives a second read after Strict Mode removes the hash", () => {
    window.history.replaceState(null, "", "/onboarding/start#email=p%40example.com");
    render(
      <StrictMode>
        <BetaParentEmailCapture />
      </StrictMode>,
    );
    expect(readStoredBetaParentEmail()).toBe("p@example.com");
    expect(window.location.hash).toBe("");
    expect(replace).not.toHaveBeenCalled();
  });

  it("keeps the stored email when guest session state is cleared", () => {
    window.history.replaceState(null, "", "/onboarding/start#email=p%40example.com");
    takeBetaParentEmailPrefill();
    clearAllAppSessionState();
    expect(readStoredBetaParentEmail()).toBe("p@example.com");
  });

  it("clears the stored email once it has been used", () => {
    storeAndCheck();
    clearStoredBetaParentEmail();
    expect(readStoredBetaParentEmail()).toBeNull();
  });
});

function storeAndCheck() {
  window.history.replaceState(null, "", "/onboarding/start#email=p%40example.com");
  expect(takeBetaParentEmailPrefill()).toBe("p@example.com");
}

describe("beta start instructions", () => {
  it("walks the four screens and forwards a valid email hash", () => {
    window.history.replaceState(null, "", "/beta/start#email=parent%40example.com");
    render(
      <>
        <InviteEmailCapture />
        <BetaStartPage />
      </>,
    );

    expect(readStoredInviteEmail()).toBe("parent@example.com");
    expect(screen.getByRole("heading", { name: "Welcome" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Opening the app…" })).toBeNull();
    expect(window.location.hash).toBe("#email=parent%40example.com");
    expect(replace).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "How to get started" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "How to share feedback" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "What to try" })).toBeTruthy();
    expect(window.location.hash).toBe("#email=parent%40example.com");

    const start = screen.getByRole("link", { name: "Start here" });
    expect(start.getAttribute("href")).toBe(
      "/onboarding/start?beta=1#email=parent%40example.com",
    );
    expect(replace).not.toHaveBeenCalled();

    window.history.replaceState(null, "", start.getAttribute("href") ?? "/onboarding/start");
    render(<BetaParentEmailCapture />);
    expect(readStoredBetaParentEmail()).toBe("parent@example.com");
    expect(readStoredInviteEmail()).toBe("parent@example.com");
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("?beta=1");
  });
});
