// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/onboarding/guest-session", () => ({
  readUserSession: () => session.value,
}));

const session = vi.hoisted(() => ({ value: null as { accessMode?: string } | null }));

import { WrapUpSurvey } from "@/components/beta/wrap-up-survey";
import { BETA_INVITE_EMAIL_STORAGE_KEY } from "@/lib/feedback/invite-email";

const fetchMock = vi.fn();

beforeEach(() => {
  session.value = null;
  sessionStorage.clear();
  window.location.hash = "";
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function answerReturn(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function answerArea(area: string, choice: string) {
  const block = screen.getByText(area).parentElement;
  if (!block) throw new Error(`missing ${area}`);
  const button = Array.from(block.querySelectorAll("button")).find(
    (item) => item.textContent === choice,
  );
  if (!button) throw new Error(`missing ${choice}`);
  fireEvent.click(button);
}

describe("WrapUpSurvey", () => {
  it("asks a guest for an email only when no invite address is saved", async () => {
    render(<WrapUpSurvey />);
    expect(await screen.findByText("Quick wrap-up survey")).toBeTruthy();
    expect(screen.getByLabelText("Your parent email (so we can match your free year)")).toBeTruthy();
    cleanup();

    sessionStorage.setItem(BETA_INVITE_EMAIL_STORAGE_KEY, "parent@example.com");
    render(<WrapUpSurvey />);
    await screen.findByText("Quick wrap-up survey");
    expect(screen.queryByLabelText(/parent email/i)).toBeNull();
  });

  it("hides the email field for a signed-in account", async () => {
    session.value = { accessMode: "registered" };
    render(<WrapUpSurvey />);
    await screen.findByText("Quick wrap-up survey");
    expect(screen.queryByLabelText(/parent email/i)).toBeNull();
  });

  it("shows a follow up only for an unlikely return or needs work, then confirms in place", async () => {
    window.location.hash = "#email=Parent@Example.com";
    render(<WrapUpSurvey />);
    await screen.findByText("Quick wrap-up survey");
    expect(screen.queryByLabelText(/parent email/i)).toBeNull();
    expect(screen.queryByText("What made you pick that? (optional)")).toBeNull();

    answerReturn("Very unlikely");
    expect(screen.getAllByText("What made you pick that? (optional)").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByPlaceholderText("What made you pick that? (optional)"), {
      target: { value: "The coins were confusing" },
    });

    answerArea("Academy", "Needs work");
    expect(screen.getAllByPlaceholderText("What made you pick that? (optional)").length).toBe(2);
    answerArea("Business Launchpad", "Okay");
    answerArea("Vault", "Didn't try it");

    fireEvent.click(screen.getByRole("button", { name: "Submit survey" }));
    expect(await screen.findByTestId("survey-sent")).toBeTruthy();
    expect(screen.getByText("Your survey has been submitted.")).toBeTruthy();
    expect(
      screen.getByText(
        "Thank you for testing NextGenAchiever$ with your child. You are all set for your free year when we launch.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Submit survey" })).toBeNull();

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as {
      returnLikelihood: string;
      returnFollowUp: string;
      academy: string;
      email: string;
    };
    expect(body.returnLikelihood).toBe("very_unlikely");
    expect(body.returnFollowUp).toBe("The coins were confusing");
    expect(body.academy).toBe("needs_work");
    expect(body.email).toBe("parent@example.com");
  });

  it("asks for the required answers before sending", async () => {
    render(<WrapUpSurvey />);
    await screen.findByText("Quick wrap-up survey");
    fireEvent.click(screen.getByRole("button", { name: "Submit survey" }));
    expect(screen.getByRole("alert").textContent).toBe("Choose an answer to continue.");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
