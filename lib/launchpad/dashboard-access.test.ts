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

import { launchpadRouteKindFromProfile, launchpadViewerIsGuest } from "@/lib/launchpad/dashboard-access";

beforeEach(() => {
  getUser.mockReset();
  state.unreadable = false;
});

describe("launchpadViewerIsGuest", () => {
  it("is true when there is no Auth user", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect(await launchpadViewerIsGuest()).toBe(true);
  });

  it("is false for any signed-in account", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    expect(await launchpadViewerIsGuest()).toBe(false);
  });

  it("sends a pending child to device play and a declined child away", () => {
    expect(
      launchpadRouteKindFromProfile({
        signedIn: true,
        accountRole: "child",
        accountStatus: "pending_consent",
      }),
    ).toBe("pending");
    expect(
      launchpadRouteKindFromProfile({
        signedIn: true,
        accountRole: "child",
        accountStatus: "active",
      }),
    ).toBe("active");
    expect(
      launchpadRouteKindFromProfile({
        signedIn: true,
        accountRole: "child",
        accountStatus: "declined",
      }),
    ).toBe("denied");
    expect(launchpadRouteKindFromProfile({ signedIn: false })).toBe("guest");
    expect(
      launchpadRouteKindFromProfile({
        signedIn: true,
        accountRole: "parent_master",
        accountStatus: "active",
      }),
    ).toBe("parent");
    expect(
      launchpadRouteKindFromProfile({
        signedIn: true,
        accountRole: "teacher",
        accountStatus: "active",
      }),
    ).toBe("denied");
  });

  it("fails closed when the session cannot be read", async () => {
    state.unreadable = true;
    expect(await launchpadViewerIsGuest()).toBe(false);
  });
});
