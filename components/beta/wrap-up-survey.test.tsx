// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/onboarding/guest-session", () => ({
  readUserSession: () => session.value,
}));

const session = vi.hoisted(() => ({ value: null as { accessMode?: string } | null }));

import { WrapUpSurvey } from "@/components/beta/wrap-up-survey";
import {
  BETA_SURVEY_STARTED_KEY,
  BETA_SURVEY_SUBMITTED_KEY,
} from "@/lib/beta/survey-nudge";
import { BETA_INVITE_EMAIL_STORAGE_KEY } from "@/lib/feedback/invite-email";
import { BETA_PARENT_EMAIL_STORAGE_KEY } from "@/lib/onboarding/beta-parent-email";

const fetchMock = vi.fn();

beforeEach(() => {
  session.value = null;
  sessionStorage.clear();
  localStorage.clear();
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
  fireEvent.click(screen.getByRole("radio", { name }));
}

function answerArea(area: string, choice: string) {
  const group = screen.getByRole("radiogroup", { name: area });
  fireEvent.click(within(group).getByRole("radio", { name: choice }));
}

function quoteGroup() {
  return screen.getByRole("radiogroup", {
    name: "Can we quote your comments on our website and social media, using your first name only?",
  });
}

function answerQuote(choice: "Yes" | "No") {
  fireEvent.click(within(quoteGroup()).getByRole("radio", { name: choice }));
}

describe("WrapUpSurvey", () => {
  it("marks the survey started as soon as the page opens", async () => {
    render(<WrapUpSurvey />);
    expect(await screen.findByText("Quick wrap-up survey")).toBeTruthy();
    expect(localStorage.getItem(BETA_SURVEY_STARTED_KEY)).toBe("1");
    expect(localStorage.getItem(BETA_SURVEY_SUBMITTED_KEY)).toBeNull();
  });

  it("asks a guest for an email only when no invite address is saved", async () => {
    render(<WrapUpSurvey />);
    expect(await screen.findByText("Quick wrap-up survey")).toBeTruthy();
    expect(screen.getByLabelText("Parent email")).toBeTruthy();
    expect(
      screen.getByText("So we know who to send your free year to. You only have to enter your email once."),
    ).toBeTruthy();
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
    expect(screen.queryByLabelText("What made you pick that? (optional)")).toBeNull();

    answerReturn("Very unlikely");
    fireEvent.change(screen.getByLabelText("What made you pick that? (optional)"), {
      target: { value: "The coins were confusing" },
    });

    answerArea("Academy", "Needs work");
    expect(screen.getAllByLabelText("What made you pick that? (optional)")).toHaveLength(2);
    answerArea("Business Launchpad", "Okay");
    answerArea("Vault", "Didn't try it");
    answerQuote("No");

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
      quoteConsent: boolean;
    };
    expect(body.returnLikelihood).toBe("very_unlikely");
    expect(body.returnFollowUp).toBe("The coins were confusing");
    expect(body.academy).toBe("needs_work");
    expect(body.email).toBe("parent@example.com");
    expect(body.quoteConsent).toBe(false);
    expect(body).not.toHaveProperty("praiseConsent");
    expect(localStorage.getItem(BETA_SURVEY_SUBMITTED_KEY)).toBe("1");
  });

  it("saves a typed parent email and sends it with the survey", async () => {
    render(<WrapUpSurvey />);
    await screen.findByText("Quick wrap-up survey");
    fireEvent.change(screen.getByLabelText("Parent email"), {
      target: { value: "Parent@Example.com" },
    });
    answerReturn("Very likely");
    answerArea("Academy", "Great");
    answerArea("Business Launchpad", "Okay");
    answerArea("Vault", "Didn't try it");
    answerQuote("Yes");
    fireEvent.click(screen.getByRole("button", { name: "Submit survey" }));
    expect(await screen.findByTestId("survey-sent")).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as {
      email: string;
    };
    expect(body.email).toBe("parent@example.com");
    expect(sessionStorage.getItem(BETA_INVITE_EMAIL_STORAGE_KEY)).toBe("parent@example.com");
    expect(sessionStorage.getItem(BETA_PARENT_EMAIL_STORAGE_KEY)).toBe("parent@example.com");
  });

  it("asks a guest for a valid parent email before sending", async () => {
    render(<WrapUpSurvey />);
    await screen.findByText("Quick wrap-up survey");
    answerReturn("Very likely");
    answerArea("Academy", "Great");
    answerArea("Business Launchpad", "Okay");
    answerArea("Vault", "Didn't try it");
    answerQuote("Yes");
    fireEvent.click(screen.getByRole("button", { name: "Submit survey" }));
    expect(screen.getByRole("alert").textContent).toBe("Enter a valid email address.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks for the required answers before sending", async () => {
    render(<WrapUpSurvey />);
    await screen.findByText("Quick wrap-up survey");
    answerQuote("Yes");
    fireEvent.click(screen.getByRole("button", { name: "Submit survey" }));
    expect(screen.getByRole("alert").textContent).toBe("Choose an answer to continue.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps submit from posting until Yes or No, and a keyboard try shows the hint", async () => {
    render(<WrapUpSurvey />);
    await screen.findByText("Quick wrap-up survey");
    const group = quoteGroup();
    const yes = within(group).getByRole("radio", { name: "Yes" });
    const no = within(group).getByRole("radio", { name: "No" });
    expect(yes.getAttribute("aria-checked")).toBe("false");
    expect(no.getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByRole("checkbox")).toBeNull();

    const submit = screen.getByRole("button", { name: "Submit survey" });
    expect(submit.hasAttribute("disabled")).toBe(false);
    expect(submit.getAttribute("aria-disabled")).toBe("true");

    function expectQuoteReminder() {
      const hint = screen.getByRole("alert");
      expect(hint.textContent).toBe("Pick Yes or No to submit.");
      expect(hint.id).toBe("quote-hint");
      expect(group.getAttribute("aria-invalid")).toBe("true");
      expect(group.getAttribute("aria-describedby")).toBe("quote-hint");
      expect(document.activeElement).toBe(yes);
      expect(fetchMock).not.toHaveBeenCalled();
    }

    fireEvent.click(submit);
    expectQuoteReminder();

    submit.focus();
    fireEvent.keyDown(submit, { key: "Enter" });
    expectQuoteReminder();

    submit.focus();
    fireEvent.keyDown(submit, { key: " " });
    expectQuoteReminder();

    answerQuote("No");
    expect(no.getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(group.hasAttribute("aria-invalid")).toBe(false);
    expect(group.hasAttribute("aria-describedby")).toBe(false);
    expect(submit.hasAttribute("aria-disabled")).toBe(false);
    expect(submit.hasAttribute("disabled")).toBe(false);
  });

  it("moves the return choices with arrow keys", async () => {
    render(<WrapUpSurvey />);
    await screen.findByText("Quick wrap-up survey");
    const group = screen.getByRole("radiogroup", {
      name: "How likely are you and your child to come back and use NextGenAchiever$ once it launches?",
    });
    const very = within(group).getByRole("radio", { name: "Very likely" });
    very.focus();
    fireEvent.keyDown(very, { key: "ArrowRight" });
    expect(within(group).getByRole("radio", { name: "Somewhat likely" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    expect(screen.queryByLabelText("What made you pick that? (optional)")).toBeNull();
    expect(document.body.textContent).not.toMatch(/\bBeta\b/);
  });
});
