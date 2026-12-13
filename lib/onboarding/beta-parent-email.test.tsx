// @vitest-environment jsdom
import { StrictMode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
  useRouter: () => ({ replace, push: vi.fn() }),
}));

import { BetaParentEmailCapture } from "@/components/onboarding/beta-parent-email-capture";
import { BetaStartRedirect } from "@/components/onboarding/beta-start-redirect";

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
    window.history.replaceState(null, "", "/beta/start#email=p%40example.com");
    render(
      <StrictMode>
        <BetaParentEmailCapture />
      </StrictMode>,
    );
    window.history.replaceState(null, "", "/beta/start#email=p%40example.com");
    render(<BetaStartRedirect />);
    expect(readStoredBetaParentEmail()).toBe("p@example.com");
    expect(window.location.hash).toBe("");
    expect(replace).toHaveBeenCalledWith("/onboarding/start");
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

describe("beta start redirect", () => {
  it("shows a short holding line", () => {
    window.history.replaceState(null, "", "/beta/start");
    render(<BetaStartRedirect />);
    expect(screen.getByRole("heading", { name: "Opening the app…" })).toBeTruthy();
  });
});
