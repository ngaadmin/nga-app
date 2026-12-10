// @vitest-environment jsdom
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

import { CreateParentProfilePanel } from "@/components/dashboard/settings/create-parent-profile-panel";
import { forgetParentSignupEmailPrefill } from "@/lib/onboarding/signup-email-hash";

const original = window.location.href;

beforeEach(() => {
  forgetParentSignupEmailPrefill();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", original);
});

const emailField = () => screen.getByLabelText(/email/i) as HTMLInputElement;

describe("parent registration email pre-fill from the go-live link", () => {
  it("pre-fills the editable email and removes the hash (Strict Mode)", () => {
    window.history.replaceState(
      null,
      "",
      "/onboarding/sign-up?as=parent#email=Parent%2Bbeta%40Example.com",
    );
    render(
      <StrictMode>
        <CreateParentProfilePanel />
      </StrictMode>,
    );
    const field = emailField();
    expect(field.value).toBe("parent+beta@example.com");
    expect(field.readOnly).toBe(false);
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("?as=parent");

    fireEvent.change(field, { target: { value: "other@example.com" } });
    expect(emailField().value).toBe("other@example.com");
  });

  it("ignores an invalid email in the hash but still removes it", () => {
    window.history.replaceState(null, "", "/onboarding/sign-up?as=parent#email=nope");
    render(<CreateParentProfilePanel />);
    expect(emailField().value).toBe("");
    expect(window.location.hash).toBe("");
  });

  it("ignores the hash on the learner sign-up path", () => {
    window.history.replaceState(null, "", "/onboarding/sign-up?as=learner#email=p%40example.com");
    render(<CreateParentProfilePanel />);
    expect(emailField().value).toBe("");
    expect(window.location.hash).toBe("#email=p%40example.com");
  });
});
