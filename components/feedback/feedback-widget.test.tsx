// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

const session = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("@/lib/onboarding/guest-session", () => ({
  readUserSession: () => session.value,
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

async function openFeedback() {
  fireEvent.click(await screen.findByTestId("feedback-button"));
}

describe("FeedbackWidget", () => {
  it("shows on the front door for a guest with the email blank", async () => {
    render(<FeedbackWidget />);
    await openFeedback();
    expect(screen.getByTestId("feedback-page").textContent).toBe("/");
    expect((screen.getByLabelText(/Email/) as HTMLInputElement).value).toBe("");
    expect(screen.getByText("Email (optional)")).toBeTruthy();
  });

  it("shows for a guest inside the dashboard and on a lesson", async () => {
    session.value = { accessMode: "guest" };
    nav.pathname = "/dashboard/academy";
    const { unmount } = render(<FeedbackWidget />);
    expect(await screen.findByTestId("feedback-button")).toBeTruthy();
    unmount();

    nav.pathname = "/dashboard/academy/lesson/101";
    render(<FeedbackWidget />);
    const button = await screen.findByTestId("feedback-button");
    expect(button.className).toContain("print:hidden");
    expect(button.className).toContain(
      "top-[calc(env(safe-area-inset-top,0px)+4.25rem)]",
    );
  });

  it("sits above the bottom nav outside a lesson and stays out of print", async () => {
    nav.pathname = "/dashboard/vault";
    render(<FeedbackWidget />);
    const button = await screen.findByTestId("feedback-button");
    expect(button.className).toContain("print:hidden");
    expect(button.className).toContain(
      "bottom-[calc(env(safe-area-inset-bottom,0px)+5.5rem)]",
    );
  });

  it("hides the email field for a signed-in parent and sends no address", async () => {
    session.value = {
      accessMode: "registered",
      accountRole: "parent_master",
      learnerEmail: "parent@example.com",
    };
    nav.pathname = "/dashboard/parent";
    render(<FeedbackWidget />);
    await openFeedback();
    expect(screen.queryByLabelText(/Email/)).toBeNull();
    expect(screen.queryByText(/Email/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/Your feedback/), {
      target: { value: "Love it" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(url).toBe("/api/feedback");
    expect(JSON.parse(init.body)).toEqual({
      pagePath: "/dashboard/parent",
      email: "",
      message: "Love it",
    });
  });

  it("shows for a signed-in learner on a lesson and never asks for an email", async () => {
    session.value = {
      accessMode: "registered",
      accountRole: "child",
      learnerEmail: "kid@example.com",
      parentEmail: "parent@example.com",
    };
    nav.pathname = "/dashboard/academy/lesson/4";
    render(<FeedbackWidget />);
    await openFeedback();
    expect(screen.queryByLabelText(/Email/)).toBeNull();
    expect(screen.queryByText(/email/i)).toBeNull();
    expect(screen.getByTestId("feedback-dialog").textContent).not.toContain("kid@example.com");
    expect(screen.getByTestId("feedback-dialog").textContent).not.toContain(
      "parent@example.com",
    );
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as {
      email: string;
      pagePath: string;
    };
    expect(body.pagePath).toBe("/dashboard/academy/lesson/4");
    expect(body.email).toBe("");
  });

  it("replaces the form with a confirmation, then can start another note", async () => {
    render(<FeedbackWidget />);
    await openFeedback();
    fireEvent.change(screen.getByLabelText(/Email/), {
      target: { value: "guest@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Your feedback/), {
      target: { value: "First note" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const sent = await screen.findByTestId("feedback-sent");
    expect(sent.textContent).toBe("Your feedback has been submitted.");
    expect(screen.getByRole("status").textContent).toBe("Your feedback has been submitted.");
    expect(screen.queryByLabelText(/Your feedback/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Submit another note" }));
    expect(screen.queryByTestId("feedback-sent")).toBeNull();
    expect(screen.getByTestId("feedback-dialog")).toBeTruthy();
    expect((screen.getByLabelText(/Your feedback/) as HTMLTextAreaElement).value).toBe("");
    expect((screen.getByLabelText(/Email/) as HTMLInputElement).value).toBe(
      "guest@example.com",
    );

    fireEvent.change(screen.getByLabelText(/Your feedback/), {
      target: { value: "Second note" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId("feedback-dialog")).toBeTruthy();
  });

  it("closes from the confirmation and can be opened again", async () => {
    render(<FeedbackWidget />);
    await openFeedback();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    fireEvent.click(await screen.findByRole("button", { name: "Close" }));
    expect(screen.queryByTestId("feedback-dialog")).toBeNull();
    await openFeedback();
    expect(screen.getByTestId("feedback-dialog")).toBeTruthy();
    expect(screen.queryByTestId("feedback-sent")).toBeNull();
    expect((screen.getByLabelText(/Your feedback/) as HTMLTextAreaElement).value).toBe("");
  });

  it("blocks a bad email and shows an error when sending fails", async () => {
    render(<FeedbackWidget />);
    await openFeedback();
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
});
