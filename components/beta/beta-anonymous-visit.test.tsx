// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BETA_ANON_DEVICE_ID_KEY,
  isBetaAnonymousVisitUuid,
  resetBetaAnonymousVisitMemoryForTests,
  resetBetaAnonymousVisitSessionForTests,
} from "@/lib/beta/anonymous-visit";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

import { BetaAnonymousVisit } from "@/components/beta/beta-anonymous-visit";

const fetchMock = vi.fn();

function postedBodies() {
  return fetchMock.mock.calls.map((call) => JSON.parse(String(call[1]?.body)));
}

beforeEach(() => {
  nav.pathname = "/";
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetBetaAnonymousVisitMemoryForTests();
  resetBetaAnonymousVisitSessionForTests();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("BetaAnonymousVisit", () => {
  it("generates a device id, stores it, and reuses it on the next visit", async () => {
    const first = render(<BetaAnonymousVisit />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const created = window.localStorage.getItem(BETA_ANON_DEVICE_ID_KEY);
    expect(created).toBeTruthy();
    expect(isBetaAnonymousVisitUuid(created ?? "")).toBe(true);
    expect(postedBodies()[0]?.deviceId).toBe(created);
    first.unmount();

    resetBetaAnonymousVisitSessionForTests();
    window.sessionStorage.clear();
    fetchMock.mockClear();

    render(<BetaAnonymousVisit />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(postedBodies()[0]?.deviceId).toBe(created);
    expect(window.localStorage.getItem(BETA_ANON_DEVICE_ID_KEY)).toBe(created);
  });

  it("maps landing, in-app, and survey routes to the funnel stages", async () => {
    nav.pathname = "/beta/start";
    window.history.replaceState(null, "", "/beta/start?utm_source=whatsapp");
    Object.defineProperty(document, "referrer", {
      configurable: true,
      get: () => "https://wa.me/15551212",
    });

    const landing = render(<BetaAnonymousVisit />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(postedBodies()[0]).toMatchObject({
      stage: "landed",
      path: "/beta/start",
      utmSource: "whatsapp",
      referrerHost: "wa.me",
    });
    landing.unmount();

    nav.pathname = "/dashboard/academy";
    window.history.replaceState(null, "", "/dashboard/academy");
    const app = render(<BetaAnonymousVisit />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(postedBodies()[1]).toMatchObject({
      stage: "entered_app",
      path: "/dashboard/academy",
    });
    app.unmount();

    nav.pathname = "/beta/survey";
    window.history.replaceState(null, "", "/beta/survey");
    render(<BetaAnonymousVisit />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(postedBodies()[2]).toMatchObject({
      stage: "survey_opened",
      path: "/beta/survey",
    });
  });

  it("sends each stage at most once per tab session", async () => {
    const first = render(<BetaAnonymousVisit />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    first.unmount();

    render(<BetaAnonymousVisit />);
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    nav.pathname = "/dashboard";
    cleanup();
    render(<BetaAnonymousVisit />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(postedBodies()[1]?.stage).toBe("entered_app");
  });

  it("falls back when localStorage is blocked", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    render(<BetaAnonymousVisit />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const deviceId = postedBodies()[0]?.deviceId as string;
    expect(isBetaAnonymousVisitUuid(deviceId)).toBe(true);
  });

  it("skips login, signup, and unmatched routes", async () => {
    nav.pathname = "/login";
    const login = render(<BetaAnonymousVisit />);
    await Promise.resolve();
    expect(fetchMock).not.toHaveBeenCalled();
    login.unmount();

    nav.pathname = "/signup";
    render(<BetaAnonymousVisit />);
    await Promise.resolve();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
