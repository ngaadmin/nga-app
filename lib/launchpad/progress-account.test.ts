/**
 * Launchpad uses the Academy account-progress save.
 * Guest and pending play stay on the device. An active account upload
 * happens from finalize, which the approval poll and the next sign-in
 * already call, so the learner does not have to reopen Launchpad.
 * A declined account never uploads. Parent-approval keys never ride along.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const saveLearnerProgressForUser = vi.hoisted(() =>
  vi.fn(async (...args: unknown[]) => {
    void args;
    return { ok: true };
  }),
);
const loadLearnerProgressByUserId = vi.hoisted(() =>
  vi.fn(async (...args: unknown[]) => {
    void args;
    return null;
  }),
);

vi.mock("@/lib/onboarding/learner-progress", () => ({
  saveLearnerProgressForUser,
  loadLearnerProgressByUserId,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({
        data: { user: { id: "11111111-1111-4111-8111-111111111111" } },
      }),
    },
  }),
}));

vi.mock("@/lib/onboarding/registered-accounts", () => ({
  REGISTERED_ACCOUNTS_STORAGE_KEY: "nga_registered_accounts_v1",
  upsertRegisteredAccount: vi.fn(),
}));

import type { AccountProgressPayload } from "@/lib/dashboard/account-progress";
import { persistRegisteredProgressNow } from "@/lib/dashboard/account-progress-sync";
import {
  APPROVAL_KEY_NO,
  APPROVAL_KEY_REQUESTED,
  APPROVAL_KEY_YES,
} from "@/lib/launchpad/parent-approval/config";
import {
  applyLaunchpadAccountProgress,
  parseLaunchpadAccountProgress,
  stripLaunchpadApprovalKeys,
} from "@/lib/launchpad/progress-account";
import {
  loadVentureTestProgress,
  saveVentureTestProgress,
} from "@/lib/launchpad/venture-test/venture-test-storage";
import { createGuestAccessSession, convertToRegisteredProfile, saveUserSession, type UserSession } from "@/lib/onboarding/guest-session";
import { finalizeRegisteredSignup } from "@/lib/onboarding/signup-finalize";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const VENTURE_KEY = "lp-venture-test:v1:dog-walking";

const offer = { kind: "selection" as const, version: 1 as const, selected: ["walks"] };

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function installWindow(): void {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: memoryStorage(),
      sessionStorage: memoryStorage(),
      dispatchEvent() {
        return true;
      },
    },
  });
}

function registeredChild(accountStatus: "PENDING_CONSENT" | "ACTIVE" | "DECLINED"): UserSession {
  return convertToRegisteredProfile({
    username: "learner1",
    accountRole: "child",
    curriculumCohort: "explorer",
    parentEmail: "parent@example.com",
    password: "secret12",
    supabaseUserId: USER_ID,
    accountStatus,
    consentApprovedAt: accountStatus === "ACTIVE" ? "2026-12-05T12:00:00.000Z" : undefined,
  });
}

function seedDeviceVenture(): void {
  saveVentureTestProgress("dog-walking", {
    completedTaskIds: ["l1-s1-b1-t1"],
    answers: {
      "l1-offer": offer,
      [APPROVAL_KEY_YES]: offer,
      [APPROVAL_KEY_REQUESTED]: offer,
      [APPROVAL_KEY_NO]: offer,
    },
    complete: false,
  });
}

function savedPayload(): AccountProgressPayload {
  const payload = saveLearnerProgressForUser.mock.calls.at(-1)?.[1] as AccountProgressPayload;
  return payload;
}

beforeEach(() => {
  installWindow();
  saveLearnerProgressForUser.mockClear();
  loadLearnerProgressByUserId.mockClear();
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

describe("Launchpad progress follows the Academy save rules", () => {
  it("keeps a guest on the device and does not upload", async () => {
    saveUserSession(
      createGuestAccessSession({
        username: "pennyguest",
        genericProfileId: "guest-penny",
        curriculumCohort: "explorer",
      }),
    );
    seedDeviceVenture();

    await persistRegisteredProgressNow();

    expect(saveLearnerProgressForUser).not.toHaveBeenCalled();
    expect(loadVentureTestProgress("dog-walking").completedTaskIds).toEqual(["l1-s1-b1-t1"]);
    expect(window.localStorage.getItem(VENTURE_KEY)).toContain("l1-s1-b1-t1");
  });

  it("uploads an active learner, including workbook answers, without approval keys", async () => {
    seedDeviceVenture();
    await finalizeRegisteredSignup(registeredChild("ACTIVE"));

    expect(saveLearnerProgressForUser).toHaveBeenCalledTimes(1);
    const launchpad = savedPayload().launchpadProgress?.["dog-walking"];
    expect(launchpad?.progress.completedTaskIds).toEqual(["l1-s1-b1-t1"]);
    expect(launchpad?.progress.answers?.["l1-offer"]).toEqual(offer);
    expect(launchpad?.progress.answers).not.toHaveProperty(APPROVAL_KEY_YES);
    expect(launchpad?.progress.answers).not.toHaveProperty(APPROVAL_KEY_REQUESTED);
    expect(launchpad?.progress.answers).not.toHaveProperty(APPROVAL_KEY_NO);
    expect(JSON.stringify(savedPayload())).not.toContain("parent-approval-");
    expect(loadVentureTestProgress("dog-walking").completedTaskIds).toEqual(["l1-s1-b1-t1"]);
  });

  it("keeps a pending child's device progress, then uploads it when consent is approved without a restart", async () => {
    seedDeviceVenture();
    await finalizeRegisteredSignup(registeredChild("PENDING_CONSENT"));

    expect(saveLearnerProgressForUser).not.toHaveBeenCalled();
    expect(loadVentureTestProgress("dog-walking").completedTaskIds).toEqual(["l1-s1-b1-t1"]);
    expect(loadVentureTestProgress("dog-walking").answers?.["l1-offer"]).toEqual(offer);

    saveVentureTestProgress("dog-walking", {
      completedTaskIds: ["l1-s1-b1-t1", "l1-s1-b2-t1"],
      answers: { "l1-offer": offer, "l1-why": { kind: "ranking", version: 1, order: ["a", "b", "c", "d", "e"], notApplicable: [] } },
    });
    saveLearnerProgressForUser.mockClear();

    await persistRegisteredProgressNow();
    expect(saveLearnerProgressForUser).not.toHaveBeenCalled();

    await finalizeRegisteredSignup(registeredChild("ACTIVE"));

    expect(saveLearnerProgressForUser).toHaveBeenCalledTimes(1);
    const launchpad = savedPayload().launchpadProgress?.["dog-walking"];
    expect(launchpad?.progress.completedTaskIds).toEqual(["l1-s1-b1-t1", "l1-s1-b2-t1"]);
    expect(launchpad?.progress.answers?.["l1-offer"]).toEqual(offer);
    expect(launchpad?.progress.answers?.["l1-why"]).toMatchObject({ kind: "ranking" });
    expect(loadVentureTestProgress("dog-walking").completedTaskIds).toEqual(["l1-s1-b1-t1", "l1-s1-b2-t1"]);
    expect(window.localStorage.getItem(VENTURE_KEY)).toContain("l1-s1-b2-t1");
  });

  it("never promotes a declined child's device progress", async () => {
    seedDeviceVenture();
    await finalizeRegisteredSignup(registeredChild("DECLINED"));

    expect(saveLearnerProgressForUser).not.toHaveBeenCalled();
    expect(loadVentureTestProgress("dog-walking").completedTaskIds).toEqual(["l1-s1-b1-t1"]);

    await persistRegisteredProgressNow();
    expect(saveLearnerProgressForUser).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(VENTURE_KEY)).toContain("l1-offer");
  });
});

describe("parent-approval keys stay out of the account copy", () => {
  it("strips the keys from a device blob before it can be stored", () => {
    const cleaned = stripLaunchpadApprovalKeys({
      completedTaskIds: ["l1-s1-b1-t1", APPROVAL_KEY_YES],
      answers: {
        "l1-offer": offer,
        [APPROVAL_KEY_YES]: offer,
      },
    });
    expect(cleaned.completedTaskIds).toEqual(["l1-s1-b1-t1"]);
    expect(cleaned.answers).toEqual({ "l1-offer": offer });

    const parsed = parseLaunchpadAccountProgress({
      "dog-walking": {
        progress: {
          completedTaskIds: ["l1-s1-b1-t1"],
          answers: { "l1-offer": offer, [APPROVAL_KEY_NO]: offer },
        },
        onboardingSeen: true,
      },
      [APPROVAL_KEY_REQUESTED]: { progress: { completedTaskIds: ["nope"] } },
    });
    expect(parsed?.["dog-walking"]?.progress.answers).toEqual({ "l1-offer": offer });
    expect(parsed).not.toHaveProperty(APPROVAL_KEY_REQUESTED);
    expect(JSON.stringify(parsed)).not.toContain("parent-approval-");
  });

  it("restores the saved venture onto an empty device so play continues", () => {
    const parsed = parseLaunchpadAccountProgress({
      "dog-walking": {
        progress: {
          completedTaskIds: ["l1-s1-b1-t1"],
          answers: { "l1-offer": offer, [APPROVAL_KEY_YES]: offer },
        },
        onboardingSeen: true,
      },
    });
    applyLaunchpadAccountProgress(parsed);
    expect(loadVentureTestProgress("dog-walking").completedTaskIds).toEqual(["l1-s1-b1-t1"]);
    expect(loadVentureTestProgress("dog-walking").answers).toEqual({ "l1-offer": offer });
    expect(window.localStorage.getItem("lp-venture-test:v1:dog-walking:onboarding-seen")).toBe("1");
    expect(window.localStorage.getItem(VENTURE_KEY)).not.toContain("parent-approval-");
  });
});
