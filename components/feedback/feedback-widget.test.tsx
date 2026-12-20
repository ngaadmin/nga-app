// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/" }));
const session = vi.hoisted(() => ({ value: null as { accessMode?: string } | null }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("@/lib/onboarding/guest-session", () => ({
  readUserSession: () => session.value,
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
  }: {
    href: string;
    children: ReactNode;
    onClick?: () => void;
  }) => (
    <a href={href} onClick={onClick}>
      {children}
    </a>
  ),
}));

import { FeedbackWidget } from "@/components/feedback/feedback-widget";
import { BETA_INVITE_EMAIL_STORAGE_KEY } from "@/lib/feedback/invite-email";
import { BETA_PARENT_EMAIL_STORAGE_KEY } from "@/lib/onboarding/beta-parent-email";

const fetchMock = vi.fn();

beforeEach(() => {
  const root = document.createElement("div");
  root.id = "modal-root";
  document.body.appendChild(root);
  nav.pathname = "/";
  session.value = null;
  window.history.replaceState(null, "", "/");
  sessionStorage.clear();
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
  it("opens a borderless panel without a page line", async () => {
    render(<FeedbackWidget />);
    const button = await screen.findByTestId("feedback-button");
    expect(button.className).toContain("border-0");
    expect(button.className).toContain("bg-[#FCA311]");
    expect(button.className).toContain("text-[#001C55]");
    expect(button.className).toContain("print:hidden");
    expect(button.className).toContain(
      "bottom-[calc(env(safe-area-inset-bottom,0px)+88px)]",
    );
    expect(button.textContent).toContain("Feedback");
    await openFeedback();
    expect(screen.getByRole("heading", { name: "Share your feedback" })).toBeTruthy();
    expect(screen.getByText("Share your thoughts on this screen.")).toBeTruthy();
    expect(screen.getByPlaceholderText("What are your thoughts on this screen?")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Love it" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Idea" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Issue" })).toBeTruthy();
    expect(screen.queryByText(/Page:/)).toBeNull();
    expect(screen.queryByText(/What's included/)).toBeNull();
    expect(screen.getByRole("link", { name: "Take the wrap-up survey" }).getAttribute("href")).toBe(
      "/beta/survey",
    );
  });

  it("asks a guest for a parent email only when no invite address is saved", async () => {
    render(<FeedbackWidget />);
    await openFeedback();
    expect(screen.getByLabelText("Parent email")).toBeTruthy();
    expect(
      screen.getByText("So we know who to send your free year to. You only have to enter your email once."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Submit this feedback" })).toHaveProperty(
      "disabled",
      true,
    );
    cleanup();

    sessionStorage.setItem(BETA_INVITE_EMAIL_STORAGE_KEY, "parent@example.com");
    render(<FeedbackWidget />);
    await openFeedback();
    expect(screen.queryByLabelText("Parent email")).toBeNull();
    cleanup();

    session.value = { accessMode: "registered" };
    render(<FeedbackWidget />);
    await openFeedback();
    expect(screen.queryByLabelText("Parent email")).toBeNull();
  });

  it("saves a typed parent email and sends it with the note", async () => {
    render(<FeedbackWidget />);
    await openFeedback();
    fireEvent.change(screen.getByPlaceholderText("What are your thoughts on this screen?"), {
      target: { value: "Loved the coins" },
    });
    fireEvent.change(screen.getByLabelText("Parent email"), {
      target: { value: "Parent@Example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit this feedback" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as {
      email: string;
      message: string;
    };
    expect(body.email).toBe("parent@example.com");
    expect(body.message).toBe("Loved the coins");
    expect(sessionStorage.getItem(BETA_INVITE_EMAIL_STORAGE_KEY)).toBe("parent@example.com");
    expect(sessionStorage.getItem(BETA_PARENT_EMAIL_STORAGE_KEY)).toBe("parent@example.com");
  });

  it("sits under the mute control on a lesson and hides on the survey pages", async () => {
    nav.pathname = "/dashboard/academy/lesson/4";
    const { unmount } = render(<FeedbackWidget />);
    const button = await screen.findByTestId("feedback-button");
    expect(button.className).toContain("right-3");
    expect(button.className).toContain("top-[calc(env(safe-area-inset-top,0px)+68px)]");
    expect(button.className).toContain("lg:top-auto");
    expect(button.className).toContain("lg:bottom-6");
    expect(button.className).toContain("lg:right-6");
    expect(button.className).not.toContain("md:top-6");
    expect(button.className).not.toContain(
      "md:right-[max(1.5rem,calc((100vw-28rem)/2-8.5rem))]",
    );
    unmount();

    nav.pathname = "/";
    window.history.replaceState(null, "", "/beta/start?step=2");
    render(<FeedbackWidget />);
    expect(screen.queryByTestId("feedback-button")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();

    for (const path of [
      "/beta/survey",
      "/beta/survey/",
      "/beta/survey?done=1",
      "/beta/start",
      "/beta/start/",
      "/beta/start?step=2",
      "/beta/start/?step=2",
      "/beta/start?step=2#email=parent%40example.com",
    ]) {
      nav.pathname = path.split(/[?#]/, 1)[0] ?? path;
      window.history.replaceState(null, "", path);
      render(<FeedbackWidget />);
      expect(screen.queryByTestId("feedback-button")).toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();
      cleanup();
    }
  });

  it("sends the chosen category, the screen, and a saved invite email", async () => {
    sessionStorage.setItem(BETA_INVITE_EMAIL_STORAGE_KEY, "parent@example.com");
    nav.pathname = "/dashboard/vault";
    render(<FeedbackWidget />);
    await openFeedback();
    fireEvent.click(screen.getByRole("button", { name: "Idea" }));
    fireEvent.change(screen.getByPlaceholderText("What are your thoughts on this screen?"), {
      target: { value: "Add a hint" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit this feedback" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as {
      pagePath: string;
      category: string;
      message: string;
      email: string;
      viewport: string;
    };
    expect(body.pagePath).toBe("/dashboard/vault");
    expect(body.category).toBe("idea");
    expect(body.message).toBe("Add a hint");
    expect(body.email).toBe("parent@example.com");
    expect(body.viewport).toMatch(/^\d+x\d+$/);
    expect(screen.queryByLabelText(/Email/)).toBeNull();
  });

  it("replaces the form with a confirmation, then can send another note or keep testing", async () => {
    sessionStorage.setItem(BETA_INVITE_EMAIL_STORAGE_KEY, "parent@example.com");
    render(<FeedbackWidget />);
    await openFeedback();
    fireEvent.change(screen.getByPlaceholderText("What are your thoughts on this screen?"), {
      target: { value: "First note" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit this feedback" }));
    expect((await screen.findByTestId("feedback-sent")).textContent).toBe(
      "Your feedback has been submitted.",
    );
    expect(
      screen.getByText(
        "Thanks for sharing. Every note helps us shape NextGenAchiever$ before launch.",
      ),
    ).toBeTruthy();
    expect(screen.queryByPlaceholderText("What are your thoughts on this screen?")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Send another note" }));
    expect(screen.queryByTestId("feedback-sent")).toBeNull();
    expect(
      (screen.getByPlaceholderText("What are your thoughts on this screen?") as HTMLTextAreaElement)
        .value,
    ).toBe("");

    fireEvent.click(screen.getByRole("button", { name: "Submit this feedback" }));
    await screen.findByTestId("feedback-sent");
    fireEvent.click(screen.getByRole("button", { name: "Keep testing" }));
    expect(screen.queryByTestId("feedback-dialog")).toBeNull();
  });
});
