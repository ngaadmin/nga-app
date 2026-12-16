import { describe, expect, it } from "vitest";
import { parentEmailReachView } from "@/lib/parent-email/reach-view";

describe("parentEmailReachView", () => {
  it("asks for an email when no parent is linked, including a missing bucket", () => {
    expect(
      parentEmailReachView({
        placement: "approval",
        bucket: null,
        hasParent: false,
        rowStatus: null,
        resendAvailableAt: null,
      }),
    ).toEqual({
      status: "ask",
      resendAvailableAt: null,
      requirePassword: false,
      canResend: false,
    });
  });

  it("shows the parent password on Settings and Level 4 once a parent is linked", () => {
    const linked = {
      bucket: "teen_13_17" as const,
      hasParent: true,
      rowStatus: null,
      resendAvailableAt: null,
    };
    expect(parentEmailReachView({ ...linked, placement: "settings" })).toMatchObject({
      requirePassword: true,
      canResend: false,
    });
    expect(parentEmailReachView({ ...linked, placement: "approval" })).toMatchObject({
      requirePassword: true,
      canResend: false,
    });
    expect(parentEmailReachView({ ...linked, placement: "academy" })).toBeNull();
  });

  it("keeps the password when a linked parent already has an unverified email", () => {
    expect(
      parentEmailReachView({
        placement: "approval",
        bucket: "under_13",
        hasParent: true,
        rowStatus: "unverified",
        resendAvailableAt: null,
      }),
    ).toMatchObject({ requirePassword: true, canResend: true, status: "unverified" });
  });
});
