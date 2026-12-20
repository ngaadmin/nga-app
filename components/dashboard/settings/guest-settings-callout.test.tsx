// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CurrencyProvider } from "@/lib/dashboard/currency-context";
import { DashboardWalletProvider } from "@/lib/dashboard/dashboard-wallet-context";
import { copyMatrix } from "@/constants/copyMatrix";
import { GUEST_SAVE_SIGN_UP_HREF } from "@/lib/onboarding/guest-save-prompt";
import {
  saveUserSession,
  type UserSession,
} from "@/lib/onboarding/guest-session";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useLinkStatus: () => ({ pending: false }),
}));

vi.mock("@/lib/parent-email/actions", () => ({
  loadParentEmailReach: vi.fn().mockResolvedValue({
    status: "verified",
    resendAvailableAt: null,
    requirePassword: false,
    canResend: false,
  }),
  resendParentEmail: vi.fn(),
  submitParentEmail: vi.fn(),
}));

import { GuestSettingsCallout } from "@/components/dashboard/settings/guest-settings-callout";
import { HomeDashboard } from "@/components/dashboard/home-dashboard";

const copy = copyMatrix.dashboard.settings.guestCallout;

const guestSession: UserSession = {
  accessMode: "guest",
  username: "lars",
  ageTier: "explorer",
  curriculumCohort: "explorer",
  accountStatus: "GUEST",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const learnerSession: UserSession = {
  accessMode: "registered",
  username: "lars",
  ageTier: "pathfinder",
  curriculumCohort: "pathfinder",
  accountStatus: "ACTIVE",
  accountRole: "child",
  createdAt: "2026-01-01T00:00:00.000Z",
  learnerEmail: "lars@example.com",
  supabaseUserId: "learner-1",
  parentApprovalRequired: false,
};

const parentSession: UserSession = {
  accessMode: "registered",
  username: "sam.parent",
  ageTier: "maverick",
  curriculumCohort: "maverick",
  accountStatus: "ACTIVE",
  accountRole: "parent_master",
  createdAt: "2026-01-01T00:00:00.000Z",
  parentEmail: "sam.parent@example.com",
  supabaseUserId: "parent-1",
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

function renderSettings() {
  return render(
    <CurrencyProvider>
      <DashboardWalletProvider>
        <HomeDashboard />
      </DashboardWalletProvider>
    </CurrencyProvider>,
  );
}

describe("GuestSettingsCallout", () => {
  it("shows aqua guest copy and an inline Sign up now link with no button or card chrome", () => {
    const { container } = render(<GuestSettingsCallout />);

    const heading = screen.getByRole("heading", { name: copy.heading });
    expect(heading.className).toContain("text-[#0CC1E0]");
    expect(screen.getByText(copy.body, { exact: false })).toBeTruthy();
    const signUp = screen.getByRole("link", { name: copy.signUpNow });
    expect(signUp.getAttribute("href")).toBe(GUEST_SAVE_SIGN_UP_HREF);
    expect(signUp.className).toMatch(/underline/);
    expect(signUp.className).toMatch(/font-semibold/);
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector("section")).toBeNull();
    expect(container.innerHTML).not.toMatch(/shadow-md|rounded-2xl|bg-\[#FFA503\]/);
    expect(container.innerHTML).toContain("text-[#0CC1E0]");
  });

  it("keeps guest Settings copy free of em dashes and the word beta", () => {
    expect(copy.heading).not.toMatch(/[\u2014\u2013]/);
    expect(copy.body).not.toMatch(/[\u2014\u2013]/);
    expect(copy.signUpNow).not.toMatch(/[\u2014\u2013]/);
    expect(`${copy.heading} ${copy.body} ${copy.signUpNow}`).not.toMatch(/\bbeta\b/i);
  });
});

describe("Settings guest callout", () => {
  it("sits under the Settings header for guests, above Display currency and This device", async () => {
    saveUserSession(guestSession);
    renderSettings();

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: copy.heading })).toBeTruthy();
    });

    const settingsHeading = screen.getByRole("heading", { name: "Settings" });
    const calloutHeading = screen.getByRole("heading", { name: copy.heading });
    const currency = screen.getByText("Display currency");
    const thisDevice = screen.getByText("This device");

    expect(
      settingsHeading.compareDocumentPosition(calloutHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      calloutHeading.compareDocumentPosition(currency) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      currency.compareDocumentPosition(thisDevice) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText(copy.body, { exact: false })).toBeTruthy();
    expect(
      screen.getByRole("link", { name: copy.signUpNow }).getAttribute("href"),
    ).toBe(GUEST_SAVE_SIGN_UP_HREF);
    expect(screen.queryByRole("button", { name: "Create an account" })).toBeNull();
  });

  it("does not show the guest callout for a signed-in learner", async () => {
    saveUserSession(learnerSession);
    renderSettings();

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Settings" })).toBeTruthy();
      expect(screen.getByText("Display currency")).toBeTruthy();
    });

    expect(screen.queryByRole("heading", { name: copy.heading })).toBeNull();
    expect(screen.queryByText(copy.body, { exact: false })).toBeNull();
    expect(screen.queryByRole("link", { name: copy.signUpNow })).toBeNull();
    expect(screen.queryByText("This device")).toBeNull();
  });

  it("does not show the guest callout for a signed-in parent", async () => {
    saveUserSession(parentSession);
    renderSettings();

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Settings" })).toBeTruthy();
      expect(screen.getByText("Display currency")).toBeTruthy();
    });

    expect(screen.queryByRole("heading", { name: copy.heading })).toBeNull();
    expect(screen.queryByText(copy.body, { exact: false })).toBeNull();
    expect(screen.queryByRole("link", { name: copy.signUpNow })).toBeNull();
    expect(screen.queryByText("This device")).toBeNull();
  });
});
