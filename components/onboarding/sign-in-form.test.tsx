// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copyMatrix } from "@/constants/copyMatrix";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  recoverPassword: vi.fn(),
  recoverUsernameByEmail: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mocks.push,
    replace: mocks.replace,
  }),
}));

vi.mock("@/lib/onboarding/registered-accounts", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/onboarding/registered-accounts")>();
  return {
    ...actual,
    recoverPassword: mocks.recoverPassword,
    recoverUsernameByEmail: mocks.recoverUsernameByEmail,
  };
});

import { SignInForm } from "@/components/onboarding/sign-in-form";

const copy = copyMatrix.onboarding.signIn;

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  mocks.push.mockClear();
  mocks.replace.mockClear();
  mocks.recoverPassword.mockReset();
  mocks.recoverUsernameByEmail.mockReset();
  mocks.recoverPassword.mockResolvedValue({
    accepted: true,
    recipientEmail: "parent@example.com",
  });
});

afterEach(() => {
  cleanup();
});

function loginInputs() {
  return {
    identifier: screen.queryByLabelText(copy.identifierLabel),
    password: screen.queryByLabelText(copy.passwordLabel),
  };
}

function recoveryInputs() {
  return {
    email: screen.queryByLabelText(copy.recoveryEmailLabel),
    username: screen.queryByLabelText(copy.recoveryLoginUsernameLabel),
  };
}

async function openForgotPassword() {
  fireEvent.click(screen.getByRole("button", { name: copy.forgotPassword }));
  expect(
    await screen.findByRole("heading", { name: copy.forgotPassword }),
  ).toBeTruthy();
}

async function submitReset() {
  const submit = screen.getByRole("button", { name: copy.recoveryCredentialSubmit });
  await waitFor(() => {
    expect(submit).not.toHaveProperty("disabled", true);
  });
  fireEvent.click(submit);
}

function expectConfirmationWithoutLoginInputs(message: string) {
  expect(
    screen.getByRole("heading", { name: copy.recoveryPasswordSuccessTitle }),
  ).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe(message);
  expect(screen.getByRole("button", { name: copy.recoveryCancel })).toBeTruthy();

  const login = loginInputs();
  expect(login.identifier).toBeNull();
  expect(login.password).toBeNull();

  const recovery = recoveryInputs();
  expect(recovery.email).toBeNull();
  expect(recovery.username).toBeNull();

  expect(screen.queryByPlaceholderText("Password")).toBeNull();
  expect(document.querySelector('input[type="password"]')).toBeNull();
  expect(document.querySelector('input[autocomplete="username"]')).toBeNull();
  expect(document.querySelector('input[autocomplete="current-password"]')).toBeNull();
  expect(document.querySelector('input[autocomplete="email"]')).toBeNull();
}

describe("SignInForm forgot-password confirmation", () => {
  it("shows a parent confirmation screen after an email-only reset request", async () => {
    render(<SignInForm />);

    fireEvent.change(screen.getByLabelText(copy.identifierLabel), {
      target: { value: "parent@example.com" },
    });
    fireEvent.change(screen.getByLabelText(copy.passwordLabel), {
      target: { value: "old-parent-password" },
    });

    await openForgotPassword();
    expect(
      (screen.getByLabelText(copy.recoveryEmailLabel) as HTMLInputElement).value,
    ).toBe("parent@example.com");

    await submitReset();

    await waitFor(() => {
      expect(mocks.recoverPassword).toHaveBeenCalledWith({
        email: "parent@example.com",
        username: "",
      });
    });

    expectConfirmationWithoutLoginInputs(copy.recoveryPasswordSuccess);
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("shows a learner confirmation screen after a username reset request", async () => {
    render(<SignInForm />);

    fireEvent.change(screen.getByLabelText(copy.identifierLabel), {
      target: { value: "kidstar" },
    });
    fireEvent.change(screen.getByLabelText(copy.passwordLabel), {
      target: { value: "old-learner-password" },
    });

    await openForgotPassword();
    expect(
      (screen.getByLabelText(copy.recoveryLoginUsernameLabel) as HTMLInputElement)
        .value,
    ).toBe("kidstar");

    fireEvent.change(screen.getByLabelText(copy.recoveryEmailLabel), {
      target: { value: "parent@example.com" },
    });

    await submitReset();

    await waitFor(() => {
      expect(mocks.recoverPassword).toHaveBeenCalledWith({
        email: "parent@example.com",
        username: "kidstar",
      });
    });

    expectConfirmationWithoutLoginInputs(copy.recoveryPasswordSuccessLearner);
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("returns to empty login fields from the confirmation screen", async () => {
    render(<SignInForm />);

    fireEvent.change(screen.getByLabelText(copy.identifierLabel), {
      target: { value: "parent@example.com" },
    });
    await openForgotPassword();
    await submitReset();

    await screen.findByRole("heading", {
      name: copy.recoveryPasswordSuccessTitle,
    });

    fireEvent.click(screen.getByRole("button", { name: copy.recoveryCancel }));

    expect(await screen.findByRole("heading", { name: copy.title })).toBeTruthy();
    expect(
      (screen.getByLabelText(copy.identifierLabel) as HTMLInputElement).value,
    ).toBe("");
    expect(
      (screen.getByLabelText(copy.passwordLabel) as HTMLInputElement).value,
    ).toBe("");
  });

  it("keeps the reset form and login credentials hidden from the confirmation when recovery fails", async () => {
    mocks.recoverPassword.mockResolvedValue({
      accepted: false,
      error: "Could not send a recovery email. Try again shortly.",
    });

    render(<SignInForm />);
    await openForgotPassword();
    fireEvent.change(screen.getByLabelText(copy.recoveryEmailLabel), {
      target: { value: "parent@example.com" },
    });
    await submitReset();

    expect(
      await screen.findByText("Could not send a recovery email. Try again shortly."),
    ).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: copy.recoveryPasswordSuccessTitle }),
    ).toBeNull();
    expect(screen.getByLabelText(copy.recoveryEmailLabel)).toBeTruthy();
  });
});
