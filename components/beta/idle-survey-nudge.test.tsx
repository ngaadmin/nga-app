// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/dashboard/academy" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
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
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
        onClick?.();
      }}
    >
      {children}
    </a>
  ),
}));

import { IdleSurveyNudge } from "@/components/beta/idle-survey-nudge";
import {
  BETA_IDLE_SURVEY_NUDGE_MS,
  BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY,
  BETA_SURVEY_STARTED_KEY,
  BETA_SURVEY_SUBMITTED_KEY,
} from "@/lib/beta/survey-nudge";

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

function advanceIdle() {
  act(() => {
    vi.advanceTimersByTime(BETA_IDLE_SURVEY_NUDGE_MS);
  });
}

function renderNudge(enabled = true) {
  return render(<IdleSurveyNudge enabled={enabled} />);
}

beforeEach(() => {
  nav.pathname = "/dashboard/academy";
  window.history.replaceState(null, "", "/dashboard/academy");
  window.localStorage.clear();
  setVisibility("visible");
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.localStorage.clear();
  document.body.innerHTML = "";
});

describe("IdleSurveyNudge", () => {
  it("fires after 5 minutes of idle and resets on tap, click, scroll, and keydown", () => {
    renderNudge();
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBeNull();

    act(() => {
      vi.advanceTimersByTime(BETA_IDLE_SURVEY_NUDGE_MS - 1);
    });
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();

    fireEvent.pointerDown(window);
    fireEvent.touchStart(window);
    fireEvent.keyDown(window, { key: "a" });
    const nested = document.createElement("div");
    document.body.appendChild(nested);
    nested.dispatchEvent(new Event("scroll"));
    fireEvent.wheel(window);

    act(() => {
      vi.advanceTimersByTime(BETA_IDLE_SURVEY_NUDGE_MS - 1);
    });
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();

    advanceIdle();
    expect(screen.getByTestId("idle-survey-nudge").textContent).toContain(
      "Before you go — two-minute survey, get your free year",
    );
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBe("1");
    expect(document.documentElement.style.getPropertyValue("--nga-survey-nudge-offset")).not.toBe(
      "",
    );
  });

  it("persists shown once fired and does not fire again on remount", () => {
    const { unmount } = renderNudge();
    advanceIdle();
    expect(screen.getByTestId("idle-survey-nudge")).toBeTruthy();
    unmount();

    renderNudge();
    advanceIdle();
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();
  });

  it("does not persist shown if unmounted before 5 minutes, so a later mount re-arms", () => {
    const { unmount } = renderNudge();
    act(() => {
      vi.advanceTimersByTime(BETA_IDLE_SURVEY_NUDGE_MS - 1_000);
    });
    unmount();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBeNull();

    renderNudge();
    advanceIdle();
    expect(screen.getByTestId("idle-survey-nudge")).toBeTruthy();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBe("1");
  });

  it("is suppressed when the survey is already started or submitted", () => {
    window.localStorage.setItem(BETA_SURVEY_STARTED_KEY, "1");
    renderNudge();
    advanceIdle();
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();
    cleanup();

    window.localStorage.clear();
    window.localStorage.setItem(BETA_SURVEY_SUBMITTED_KEY, "1");
    renderNudge();
    advanceIdle();
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();
  });

  it("is suppressed on survey, start, login, onboarding, and parent-approval routes", () => {
    for (const path of [
      "/beta/survey",
      "/beta/start",
      "/login",
      "/signup",
      "/onboarding",
      "/onboarding/sign-in",
      "/onboarding/parent-consent",
      "/parent-approval",
    ]) {
      nav.pathname = path;
      window.history.replaceState(null, "", path);
      renderNudge();
      advanceIdle();
      expect(screen.queryByTestId("idle-survey-nudge"), path).toBeNull();
      expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBeNull();
      cleanup();
    }
  });

  it("does not run when beta mode is off", () => {
    renderNudge(false);
    advanceIdle();
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBeNull();
  });

  it("shows on desktop mouseleave toward the tab bar and ignores a side exit", () => {
    renderNudge();
    fireEvent.mouseLeave(document.documentElement, { clientY: 12 });
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();

    fireEvent.mouseLeave(document.documentElement, { clientY: 0 });
    expect(screen.getByTestId("idle-survey-nudge")).toBeTruthy();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBe("1");

    advanceIdle();
    expect(screen.getAllByTestId("idle-survey-nudge")).toHaveLength(1);
  });

  it("lets idle and exit-intent cancel each other so only one nudge appears", () => {
    renderNudge();
    fireEvent.mouseLeave(document, { clientY: -1 });
    expect(screen.getByTestId("idle-survey-nudge")).toBeTruthy();
    advanceIdle();
    expect(screen.getAllByTestId("idle-survey-nudge")).toHaveLength(1);
    cleanup();
    window.localStorage.clear();

    renderNudge();
    advanceIdle();
    expect(screen.getByTestId("idle-survey-nudge")).toBeTruthy();
    fireEvent.mouseLeave(document.documentElement, { clientY: 0 });
    expect(screen.getAllByTestId("idle-survey-nudge")).toHaveLength(1);
  });

  it("arms on hide and shows only after the page is visible again", () => {
    const { unmount } = renderNudge();
    act(() => {
      setVisibility("hidden");
    });
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBeNull();

    unmount();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBeNull();

    renderNudge();
    act(() => {
      setVisibility("hidden");
    });
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBeNull();
    act(() => {
      setVisibility("visible");
    });
    expect(screen.getByTestId("idle-survey-nudge")).toBeTruthy();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBe("1");
  });

  it("arms on pagehide and shows on pageshow without burning shown while gone", () => {
    const { unmount } = renderNudge();
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBeNull();
    unmount();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBeNull();

    renderNudge();
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("pageshow"));
    });
    expect(screen.getByTestId("idle-survey-nudge")).toBeTruthy();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBe("1");
  });

  it("defers the banner while a modal is open and does not persist shown until it appears", async () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    document.body.appendChild(dialog);

    renderNudge();
    advanceIdle();
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBeNull();

    await act(async () => {
      dialog.remove();
      await Promise.resolve();
    });
    expect(screen.getByTestId("idle-survey-nudge")).toBeTruthy();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBe("1");
  });

  it("sends the CTA to the wrap-up survey and hides on dismiss", () => {
    renderNudge();
    advanceIdle();
    const link = screen.getByRole("link", { name: "Take survey" });
    expect(link.getAttribute("href")).toBe("/beta/survey");
    fireEvent.click(link);
    expect(window.localStorage.getItem(BETA_SURVEY_STARTED_KEY)).toBe("1");
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();
    cleanup();

    window.localStorage.clear();
    renderNudge();
    advanceIdle();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss survey reminder" }));
    expect(screen.queryByTestId("idle-survey-nudge")).toBeNull();
    expect(window.localStorage.getItem(BETA_IDLE_SURVEY_NUDGE_SHOWN_KEY)).toBe("1");
  });
});
