// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

const session = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("@/lib/onboarding/guest-session", () => ({
  readUserSession: () => session.value,
}));
vi.mock("@/lib/onboarding/registered-accounts", () => ({
  resolveHouseholdEmail: (s: { learnerEmail?: string; parentEmail?: string; accountRole?: string }) =>
    s.accountRole === "parent_master" ? (s.learnerEmail ?? null) : (s.parentEmail ?? null),
}));

import { FeedbackWidget } from "@/components/feedback/feedback-widget";

const fetchMock = vi.fn();

beforeEach(() => {
  const root = document.createElement("div");
  root.id = "modal-root";
  document.body.appendChild(root);
  session.value = null;
  nav.pathname = "/";
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("FeedbackWidget", () => {
  it("shows on the front door for a guest with the email blank", async () => {
    render(<FeedbackWidget />);
    fireEvent.click(await screen.findByTestId("feedback-button"));
    expect(screen.getByTestId("feedback-page").textContent).toBe("/");
    expect((screen.getByLabelText(/Email/) as HTMLInputElement).value).toBe("");
  });

  it("sends the page it was opened from, the text and the email", async () => {
    session.value = {
      accessMode: "registered",
      accountRole: "parent_master",
      learnerEmail: "parent@example.com",
    };
    nav.pathname = "/dashboard/parent";
    render(<FeedbackWidget />);
    fireEvent.click(await screen.findByTestId("feedback-button"));
    expect((screen.getByLabelText(/Email/) as HTMLInputElement).value).toBe(
      "parent@example.com",
    );
    fireEvent.change(screen.getByLabelText(/Your feedback/), {
      target: { value: "Love it" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(url).toBe("/api/feedback");
    expect(JSON.parse(init.body)).toEqual({
      pagePath: "/dashboard/parent",
      email: "parent@example.com",
      message: "Love it",
    });
    expect(await screen.findByRole("status")).toBeTruthy();
  });

  it("can be used again after sending", async () => {
    render(<FeedbackWidget />);
    fireEvent.click(await screen.findByTestId("feedback-button"));
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    fireEvent.click(await screen.findByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByTestId("feedback-button"));
    expect(screen.getByTestId("feedback-dialog")).toBeTruthy();
  });

  it("blocks a bad email and shows an error when sending fails", async () => {
    render(<FeedbackWidget />);
    fireEvent.click(await screen.findByTestId("feedback-button"));
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "nope" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Enter a valid email address.");

    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "" } });
    fetchMock.mockResolvedValue({ ok: false });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("Could not send. Try again."),
    );
  });

  it("does not render for a signed-in learner", async () => {
    session.value = { accessMode: "registered", accountRole: "child" };
    nav.pathname = "/dashboard/academy";
    render(<FeedbackWidget />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByTestId("feedback-button")).toBeNull();
  });

  it("does not render for a guest inside the dashboard", async () => {
    session.value = { accessMode: "guest" };
    nav.pathname = "/dashboard/academy";
    render(<FeedbackWidget />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByTestId("feedback-button")).toBeNull();
  });
});
