// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LearnerAccountSnapshot } from "@/lib/onboarding/learner-account";

const replace = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const saveBetaHousehold = vi.hoisted(() => vi.fn());
const saveBetaLearnerInvite = vi.hoisted(() => vi.fn());
const handoffBetaSaveToChild = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh, push: vi.fn() }),
}));

vi.mock("@/lib/onboarding/save-beta-household", () => ({
  saveBetaHousehold,
}));

vi.mock("@/lib/onboarding/save-beta-learner-invite", () => ({
  saveBetaLearnerInvite,
}));

vi.mock("@/lib/onboarding/beta-save-handoff", () => ({
  handoffBetaSaveToChild,
}));

import { SaveBetaProgressForm } from "@/components/onboarding/save-beta-progress-form";
import { rememberInviteEmail } from "@/lib/feedback/invite-email";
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
  saveBetaLearnerInvite.mockReset();
  handoffBetaSaveToChild.mockReset();
  handoffBetaSaveToChild.mockResolvedValue({
    accessMode: "registered",
    accountRole: "child",
    supabaseUserId: "child-id",
  });
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
});

function startGuest(cohort: "explorer" | "pathfinder" | "maverick" = "explorer") {
  saveUserSession(
    createGuestAccessSession({
      username: "penny1001",
      genericProfileId: "guest-1",
      curriculumCohort: cohort,
    }),
  );
}

async function chooseParent() {
  fireEvent.click(await screen.findByRole("button", { name: "Parent" }));
}

async function chooseLearner() {
  fireEvent.click(await screen.findByRole("button", { name: "Learner" }));
}

async function fillParentAdult(password = "parentpass1") {
  fireEvent.change(await screen.findByLabelText("Parent password"), {
    target: { value: password },
  });
  fireEvent.change(screen.getByLabelText("Confirm parent password"), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole("checkbox"));
}

async function fillLearnerFields(
  username = "kidstar",
  password = "learner1",
  birthYear = String(new Date().getFullYear() - 12 - 1),
) {
  fireEvent.change(await screen.findByLabelText("Learner username"), {
    target: { value: username },
  });
  fireEvent.change(screen.getByLabelText("Learner password"), {
    target: { value: password },
  });
  fireEvent.change(screen.getByLabelText("Confirm learner password"), {
    target: { value: password },
  });
  fireEvent.change(screen.getByLabelText(/year w/i), {
    target: { value: birthYear },
  });
}

describe("SaveBetaProgressForm", () => {
  it("asks parent or learner first for an unauthenticated guest", async () => {
    startGuest("pathfinder");
    render(<SaveBetaProgressForm />);
    expect(await screen.findByRole("heading", { name: "Parent or learner?" })).toBeTruthy();
    expect(screen.queryByLabelText("Parent password")).toBeNull();
    expect(screen.queryByLabelText("Learner username")).toBeNull();
  });

  it("shows a red inline error when the parent password is too short or mismatched", async () => {
    storeBetaParentEmail("parent@example.com");
    startGuest("pathfinder");
    render(<SaveBetaProgressForm />);
    await chooseParent();

    const password = (await screen.findByLabelText("Parent password")) as HTMLInputElement;
    expect(password.getAttribute("aria-describedby")).toContain("parent-password-help");
    expect(screen.getByText("Use at least 10 characters for your password.")).toBeTruthy();

    fireEvent.change(password, { target: { value: "12345678" } });
    fireEvent.change(screen.getByLabelText("Confirm parent password"), {
      target: { value: "123456789" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    const help = screen.getByText("Use at least 10 characters for your password.");
    expect(help.getAttribute("role")).toBe("alert");
    expect(help.getAttribute("aria-live")).toBe("polite");
    expect(password.getAttribute("aria-invalid")).toBe("true");
    expect(password.className).toContain("border-[#E11D48]");
    expect(screen.getByText("Passwords don't match.")).toBeTruthy();
    const confirm = screen.getByLabelText("Confirm parent password");
    expect(confirm.getAttribute("aria-invalid")).toBe("true");
    expect(confirm.className).toContain("border-[#E11D48]");
    expect(saveBetaHousehold).not.toHaveBeenCalled();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("prefills a parent email saved from guest feedback when no invite hash was stored", async () => {
    rememberInviteEmail("Parent@Example.com");
    startGuest("explorer");
    render(<SaveBetaProgressForm />);
    await chooseParent();
    const email = (await screen.findByLabelText("Parent email")) as HTMLInputElement;
    expect(email.value).toBe("parent@example.com");
  });

  it("prefills the stored email, keeps the guest track, and hands the browser to the child", async () => {
    storeBetaParentEmail("Parent+beta@Example.com");
    startGuest("explorer");
    saveBetaHousehold.mockResolvedValue({
      success: true,
      progressSaved: true,
      account: child,
    });

    render(<SaveBetaProgressForm />);
    await chooseParent();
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

    await fillParentAdult();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByText("Explorer")).toBeTruthy();
    expect(screen.getByText("Ages 10 to 13")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Pathfinder/ })).toBeNull();

    await fillLearnerFields();
    fireEvent.click(screen.getByRole("button", { name: "Save progress" }));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/dashboard/academy");
    });

    expect(saveBetaHousehold).toHaveBeenCalledWith(
      expect.objectContaining({
        parentEmail: "parent+beta@example.com",
        childUsername: "kidstar",
        cohort: "explorer",
        birthYear: new Date().getFullYear() - 12 - 1,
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
    await chooseParent();
    fireEvent.change(await screen.findByLabelText("Parent email"), {
      target: { value: "parent@example.com" },
    });
    await fillParentAdult();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Pick the track that matches your child's age.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Pathfinder/ }));
    await fillLearnerFields();
    fireEvent.click(screen.getByRole("button", { name: "Save progress" }));
    await waitFor(() => {
      expect(saveBetaHousehold).toHaveBeenCalledWith(
        expect.objectContaining({
          cohort: "pathfinder",
          birthYear: new Date().getFullYear() - 12 - 1,
        }),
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
    await chooseParent();
    await fillParentAdult();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillLearnerFields();
    fireEvent.click(screen.getByRole("button", { name: "Save progress" }));
    expect(
      await screen.findByText(/Submit this form again with the same parent password/),
    ).toBeTruthy();
    expect(handoffBetaSaveToChild).not.toHaveBeenCalled();
    expect(readStoredBetaParentEmail()).toBe("parent@example.com");
    expect(replace).not.toHaveBeenCalled();
  });

  it("lets a learner save without a parent password and sends the parent invite", async () => {
    storeBetaParentEmail("parent@example.com");
    startGuest("pathfinder");
    saveBetaLearnerInvite.mockResolvedValue({
      success: true,
      progressSaved: true,
      account: { ...child, username: "Pinda1", curriculumCohort: "pathfinder" },
    });

    render(<SaveBetaProgressForm />);
    await chooseLearner();
    expect(screen.queryByLabelText("Parent password")).toBeNull();
    expect(await screen.findByText("Pathfinder")).toBeTruthy();
    await fillLearnerFields("Pinda1", "learner1");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    const email = (await screen.findByLabelText("Parent email")) as HTMLInputElement;
    expect(email.value).toBe("parent@example.com");
    expect(screen.queryByLabelText("Parent password")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save progress" }));

    await waitFor(() => {
      expect(saveBetaLearnerInvite).toHaveBeenCalledWith(
        expect.objectContaining({
          parentEmail: "parent@example.com",
          childUsername: "Pinda1",
          childPassword: "learner1",
          cohort: "pathfinder",
          birthYear: new Date().getFullYear() - 12 - 1,
        }),
      );
    });
    expect(saveBetaHousehold).not.toHaveBeenCalled();
    expect(handoffBetaSaveToChild).toHaveBeenCalled();
  });

  it("asks for a learner birth year on the parent path and shows a red inline error", async () => {
    startGuest("explorer");
    render(<SaveBetaProgressForm />);
    await chooseParent();
    fireEvent.change(await screen.findByLabelText("Parent email"), {
      target: { value: "parent@example.com" },
    });
    await fillParentAdult();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    const year = (await screen.findByLabelText(
      "What year was your learner born?",
    )) as HTMLSelectElement;
    expect(year).toBeTruthy();
    await fillLearnerFields("kidstar", "learner1", "");
    fireEvent.click(screen.getByRole("button", { name: "Save progress" }));

    const error = await screen.findByText("Choose the year your learner was born.");
    expect(error.getAttribute("role")).toBe("alert");
    expect(error.getAttribute("aria-live")).toBe("polite");
    expect(year.getAttribute("aria-invalid")).toBe("true");
    expect(year.className).toContain("border-[#E11D48]");
    expect(saveBetaHousehold).not.toHaveBeenCalled();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("asks for a learner birth year on the learner path and shows a red inline error", async () => {
    startGuest("pathfinder");
    render(<SaveBetaProgressForm />);
    await chooseLearner();
    const year = (await screen.findByLabelText(
      "What year were you born?",
    )) as HTMLSelectElement;
    await fillLearnerFields("Pinda1", "learner1", "");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    const error = await screen.findByText("Choose the year you were born.");
    expect(error.getAttribute("role")).toBe("alert");
    expect(error.getAttribute("aria-live")).toBe("polite");
    expect(year.getAttribute("aria-invalid")).toBe("true");
    expect(year.className).toContain("border-[#E11D48]");
    expect(saveBetaLearnerInvite).not.toHaveBeenCalled();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });
});
