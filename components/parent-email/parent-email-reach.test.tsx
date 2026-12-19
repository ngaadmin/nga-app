// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copyMatrix } from "@/constants/copyMatrix";

const loadParentEmailReach = vi.hoisted(() => vi.fn());
const resendParentEmail = vi.hoisted(() => vi.fn());
const submitParentEmail = vi.hoisted(() => vi.fn());

vi.mock("@/lib/parent-email/actions", () => ({
  loadParentEmailReach,
  resendParentEmail,
  submitParentEmail,
}));

vi.mock("@/lib/ui/use-hydrated", () => ({
  useHydrated: () => true,
}));

import { ParentEmailReach } from "@/components/parent-email/parent-email-reach";

afterEach(cleanup);

beforeEach(() => {
  loadParentEmailReach.mockReset();
  resendParentEmail.mockReset();
  submitParentEmail.mockReset();
});

describe("ParentEmailReach Level 4", () => {
  it("lets a learner resend with email only and never asks for a parent password", async () => {
    loadParentEmailReach.mockResolvedValue({
      status: "unverified",
      resendAvailableAt: null,
      requirePassword: false,
      canResend: true,
    });
    render(<ParentEmailReach placement="approval" />);

    expect(await screen.findByLabelText("Parent email")).toBeTruthy();
    expect(document.querySelector('input[name="parentPassword"]')).toBeNull();
    expect(screen.queryByText(copyMatrix.parentEmailReach.passwordHint)).toBeNull();
    expect(screen.getByRole("button", { name: copyMatrix.parentEmailReach.resend })).toBeTruthy();
    expect(screen.queryByText(/Your parent enters their password/)).toBeNull();
  });

  it("still asks for the parent password on Settings", async () => {
    loadParentEmailReach.mockResolvedValue({
      status: "verified",
      resendAvailableAt: null,
      requirePassword: true,
      canResend: false,
    });
    render(<ParentEmailReach placement="settings" />);

    expect(await screen.findByText("Parent password")).toBeTruthy();
    expect(document.querySelector('input[name="parentPassword"]')).toBeTruthy();
    expect(screen.getByText(copyMatrix.parentEmailReach.settingsVerifiedBody)).toBeTruthy();
  });

  it("hides the Level 4 email form once the parent email is verified", async () => {
    loadParentEmailReach.mockResolvedValue({
      status: "verified",
      resendAvailableAt: null,
      requirePassword: false,
      canResend: true,
    });
    render(<ParentEmailReach placement="approval" />);

    expect(
      await screen.findByText(copyMatrix.parentEmailReach.approvalVerifiedHint),
    ).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByLabelText("Parent email")).toBeNull();
    });
    expect(document.querySelector('input[name="parentPassword"]')).toBeNull();
  });
});
