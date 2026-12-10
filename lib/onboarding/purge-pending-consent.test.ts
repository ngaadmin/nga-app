// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  PENDING_PARENT_CONSENT_KEY,
  purgeExpiredPendingParentConsents,
} from "@/lib/onboarding/parent-consent-pending";

function entry(createdAt: string, token: string) {
  return {
    token,
    parentEmail: "parent@example.com",
    childUsername: `kid-${token}`,
    kind: "vpc",
    cohort: "explorer",
    createdAt,
  };
}

describe("purgeExpiredPendingParentConsents", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("removes the stored consent once every entry is past 24 hours", () => {
    const old = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    window.localStorage.setItem(
      PENDING_PARENT_CONSENT_KEY,
      JSON.stringify({ entries: [entry(old, "a")] }),
    );
    purgeExpiredPendingParentConsents();
    expect(window.localStorage.getItem(PENDING_PARENT_CONSENT_KEY)).toBeNull();
  });

  it("keeps fresh entries and drops only the expired ones", () => {
    const old = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    const fresh = new Date().toISOString();
    window.localStorage.setItem(
      PENDING_PARENT_CONSENT_KEY,
      JSON.stringify({ entries: [entry(old, "a"), entry(fresh, "b")] }),
    );
    purgeExpiredPendingParentConsents();
    const stored = JSON.parse(
      window.localStorage.getItem(PENDING_PARENT_CONSENT_KEY) ?? "{}",
    ) as { entries: { token: string }[] };
    expect(stored.entries.map((e) => e.token)).toEqual(["b"]);
  });

  it("does nothing when no consent is stored", () => {
    expect(() => purgeExpiredPendingParentConsents()).not.toThrow();
  });
});
