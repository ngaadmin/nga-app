import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const getUser = vi.fn();
const state = { unreadable: false };
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (state.unreadable) throw new Error("down");
    return { auth: { getUser } };
  },
}));

import { launchpadViewerIsGuest, resolveLaunchpadDashboardViewer } from "@/lib/launchpad/dashboard-access";

beforeEach(() => {
  getUser.mockReset();
  state.unreadable = false;
});

describe("resolveLaunchpadDashboardViewer", () => {
  it("gives an active learner and a parent the real flow, and a guest the gated flow", () => {
    expect(resolveLaunchpadDashboardViewer({ learnerMayEnter: true, isParent: false, isGuest: false })).toBe("learner");
    expect(resolveLaunchpadDashboardViewer({ learnerMayEnter: false, isParent: true, isGuest: false })).toBe("parent");
    expect(resolveLaunchpadDashboardViewer({ learnerMayEnter: false, isParent: false, isGuest: true })).toBe("guest");
    expect(resolveLaunchpadDashboardViewer({ learnerMayEnter: false, isParent: false, isGuest: false })).toBe("blocked");
  });

  it("keeps a parent from being treated as the learner when both flags are set", () => {
    expect(resolveLaunchpadDashboardViewer({ learnerMayEnter: true, isParent: true, isGuest: true })).toBe("learner");
  });
});

describe("launchpadViewerIsGuest", () => {
  it("is true when there is no Auth user", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect(await launchpadViewerIsGuest()).toBe(true);
  });

  it("is false for any signed-in account, so a pending child still goes back to the dashboard", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    expect(await launchpadViewerIsGuest()).toBe(false);
  });

  it("fails closed when the session cannot be read", async () => {
    state.unreadable = true;
    expect(await launchpadViewerIsGuest()).toBe(false);
  });
});
