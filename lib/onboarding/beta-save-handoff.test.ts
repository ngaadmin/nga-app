import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const saveLearnerProgressForUser = vi.hoisted(() =>
  vi.fn(async (...args: unknown[]) => {
    void args;
    return { ok: true };
  }),
);

vi.mock("@/lib/onboarding/learner-progress", () => ({
  saveLearnerProgressForUser,
  loadLearnerProgressByUserId: vi.fn(async () => null),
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

import {
  completeAcademyMilestone,
  defaultAcademyMilestones,
  readAcademyMilestones,
  saveAcademyMilestones,
} from "@/lib/dashboard/academy-progress-storage";
import type { LearnerAccountSnapshot } from "@/lib/onboarding/learner-account";
import { handoffBetaSaveToChild } from "@/lib/onboarding/beta-save-handoff";
import {
  createGuestAccessSession,
  readUserSession,
  saveUserSession,
} from "@/lib/onboarding/guest-session";

const CHILD_ID = "11111111-1111-4111-8111-111111111111";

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

function childAccount(
  role: LearnerAccountSnapshot["accountRole"] = "child",
): LearnerAccountSnapshot {
  return {
    userId: CHILD_ID,
    username: "kidstar",
    curriculumCohort: "explorer",
    accountRole: role,
    accountStatus: "active",
    consentApprovedAt: "2026-12-11T00:00:00.000Z",
    parentApprovalRequired: null,
    parentEmail: "parent@example.com",
    learnerEmail: null,
  };
}

beforeEach(() => {
  installWindow();
  saveLearnerProgressForUser.mockClear();
  const guest = createGuestAccessSession({
    username: "pennyguest",
    genericProfileId: "guest-penny",
    curriculumCohort: "explorer",
  });
  saveUserSession(guest);
  saveAcademyMilestones(completeAcademyMilestone(1, defaultAcademyMilestones()));
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

describe("handoffBetaSaveToChild", () => {
  it("moves guest lesson progress onto the child session", async () => {
    const session = await handoffBetaSaveToChild({
      account: childAccount(),
      childPassword: "learner1",
    });

    expect(session.accessMode).toBe("registered");
    expect(session.accountRole).toBe("child");
    expect(session.supabaseUserId).toBe(CHILD_ID);
    expect(readUserSession()?.accountRole).toBe("child");
    expect(readUserSession()?.accountRole).not.toBe("parent_master");
    expect(saveLearnerProgressForUser).toHaveBeenCalledTimes(1);
    expect(saveLearnerProgressForUser.mock.calls[0]?.[0]).toBe(CHILD_ID);
    const payload = saveLearnerProgressForUser.mock.calls[0]?.[1] as {
      academyProgress?: { id: number; status: string }[];
    };
    expect(payload.academyProgress?.find((node) => node.id === 1)?.status).toBe(
      "completed",
    );
    expect(readAcademyMilestones().find((node) => node.id === 1)?.status).toBe(
      "completed",
    );
  });

  it("refuses to open a parent session", async () => {
    await expect(
      handoffBetaSaveToChild({
        account: childAccount("parent_master"),
        childPassword: "learner1",
      }),
    ).rejects.toThrow(/learner session/i);
    expect(readUserSession()?.accessMode).toBe("guest");
    expect(saveLearnerProgressForUser).not.toHaveBeenCalled();
  });
});
