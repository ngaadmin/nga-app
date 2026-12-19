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

  it("asks for the parent password on Settings once a parent is linked", () => {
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
      requirePassword: false,
      canResend: false,
    });
    expect(parentEmailReachView({ ...linked, placement: "academy" })).toBeNull();
  });

  it("never asks for a parent password on the Level 4 stop", () => {
    expect(
      parentEmailReachView({
        placement: "approval",
        bucket: "under_13",
        hasParent: true,
        rowStatus: "unverified",
        resendAvailableAt: null,
      }),
    ).toMatchObject({ requirePassword: false, canResend: true, status: "unverified" });
    expect(
      parentEmailReachView({
        placement: "settings",
        bucket: "under_13",
        hasParent: true,
        rowStatus: "unverified",
        resendAvailableAt: null,
      }),
    ).toMatchObject({ requirePassword: true, canResend: true, status: "unverified" });
  });
});
