// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LearnerAccountSnapshot } from "@/lib/onboarding/learner-account";

const replace = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const saveBetaHousehold = vi.hoisted(() => vi.fn());
const handoffBetaSaveToChild = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh, push: vi.fn() }),
}));

vi.mock("@/lib/onboarding/save-beta-household", () => ({
  saveBetaHousehold,
}));

vi.mock("@/lib/onboarding/beta-save-handoff", () => ({
  handoffBetaSaveToChild,
}));

import { SaveBetaProgressForm } from "@/components/onboarding/save-beta-progress-form";
import { storeBetaParentEmail } from "@/lib/onboarding/beta-parent-email";
import {
  createGuestAccessSession,
  saveUserSession,
} from "@/lib/onboarding/guest-session";
import { readStoredBetaParentEmail } from "@/lib/onboarding/beta-parent-email";

const child: LearnerAccountSnapshot = {
  userId: "child-id",
  username: "kidstar",
  curriculumCohort: "explorer",
  accountRole: "child",
  accountStatus: "active",
  consentApprovedAt: "2026-12-11T00:00:00.000Z",
  parentApprovalRequired: null,
  parentEmail: "parent@example.com",
  learnerEmail: null,
};

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  replace.mockClear();
  refresh.mockClear();
  saveBetaHousehold.mockReset();
  handoffBetaSaveToChild.mockReset();
  handoffBetaSaveToChild.mockResolvedValue({
    accessMode: "registered",
    accountRole: "child",
    supabaseUserId: "child-id",
  });
});

afterEach(() => {
  cleanup();
});

async function fillPasswords() {
  fireEvent.change(await screen.findByLabelText("Parent password"), {
    target: { value: "parentpass1" },
  });
  fireEvent.change(screen.getByLabelText("Confirm parent password"), {
    target: { value: "parentpass1" },
  });
  fireEvent.change(screen.getByLabelText("Learner username"), {
    target: { value: "kidstar" },
  });
  fireEvent.change(screen.getByLabelText("Learner password"), {
    target: { value: "learner1" },
  });
  fireEvent.change(screen.getByLabelText("Confirm learner password"), {
    target: { value: "learner1" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
}

describe("SaveBetaProgressForm", () => {
  it("prefills the stored email, keeps the guest track, and hands the browser to the child", async () => {
    storeBetaParentEmail("Parent+beta@Example.com");
    saveUserSession(
      createGuestAccessSession({
        username: "penny1001",
        genericProfileId: "guest-1",
        curriculumCohort: "explorer",
      }),
    );
    saveBetaHousehold.mockResolvedValue({
      success: true,
      progressSaved: true,
      account: child,
    });

    render(<SaveBetaProgressForm />);
    const email = (await screen.findByLabelText("Parent email")) as HTMLInputElement;
    expect(email.value).toBe("parent+beta@example.com");
    expect(email.readOnly).toBe(false);
    expect(screen.getByRole("link", { name: "Beta Terms" }).getAttribute("href")).toBe(
      "/beta/terms",
    );
    expect(screen.getByRole("link", { name: "Beta Terms" }).getAttribute("target")).toBe(
      "_blank",
    );
    expect(
      screen.getByRole("link", { name: "Terms and Conditions" }).getAttribute("href"),
    ).toBe("/terms");
    expect(screen.getByRole("link", { name: "Privacy Policy" }).getAttribute("href")).toBe(
      "/privacy",
    );
    expect(screen.getByRole("checkbox").closest("[data-terms-consent]")?.textContent).toBe(
      "The parent agrees to the Beta Terms, the Terms and Conditions and the Privacy Policy.",
    );
    expect(screen.getByText("Explorer")).toBeTruthy();
    expect(screen.getByText("Ages 10 to 13")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Pathfinder/ })).toBeNull();

    await fillPasswords();
    fireEvent.click(screen.getByRole("button", { name: "Save progress" }));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/dashboard/academy");
    });

    expect(saveBetaHousehold).toHaveBeenCalledWith(
      expect.objectContaining({
        parentEmail: "parent+beta@example.com",
        childUsername: "kidstar",
        cohort: "explorer",
        termsAccepted: true,
      }),
    );
    const sent = saveBetaHousehold.mock.calls[0]?.[0] as { progress?: unknown };
    expect(sent.progress).toBeTruthy();
    expect(handoffBetaSaveToChild).toHaveBeenCalledWith({
      account: child,
      childPassword: "learner1",
    });
    expect(readStoredBetaParentEmail()).toBeNull();
    expect(refresh).toHaveBeenCalled();
  });

  it("shows a cohort picker when guest play did not choose one", async () => {
    saveBetaHousehold.mockResolvedValue({
      success: true,
      progressSaved: true,
      account: { ...child, curriculumCohort: "pathfinder" },
    });
    render(<SaveBetaProgressForm />);
    expect(await screen.findByText("Pick the track that matches your child's age.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Pathfinder/ }));
    fireEvent.change(screen.getByLabelText("Parent email"), {
      target: { value: "parent@example.com" },
    });
    await fillPasswords();
    fireEvent.click(screen.getByRole("button", { name: "Save progress" }));
    await waitFor(() => {
      expect(saveBetaHousehold).toHaveBeenCalledWith(
        expect.objectContaining({ cohort: "pathfinder" }),
      );
    });
  });

  it("keeps the stored email when saving fails", async () => {
    storeBetaParentEmail("parent@example.com");
    saveUserSession(
      createGuestAccessSession({
        username: "penny1002",
        genericProfileId: "guest-2",
        curriculumCohort: "maverick",
      }),
    );
    saveBetaHousehold.mockResolvedValue({
      success: false,
      error: "We saved the parent login but not the learner profile. Submit this form again with the same parent password to finish.",
    });
    render(<SaveBetaProgressForm />);
    await fillPasswords();
    fireEvent.click(screen.getByRole("button", { name: "Save progress" }));
    expect(
      await screen.findByText(/Submit this form again with the same parent password/),
    ).toBeTruthy();
    expect(handoffBetaSaveToChild).not.toHaveBeenCalled();
    expect(readStoredBetaParentEmail()).toBe("parent@example.com");
    expect(replace).not.toHaveBeenCalled();
  });
});
