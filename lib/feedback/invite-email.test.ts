// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  BETA_INVITE_EMAIL_STORAGE_KEY,
  parseInviteEmailHash,
  readStoredInviteEmail,
  rememberInviteEmail,
  rememberInviteEmailFromHash,
} from "@/lib/feedback/invite-email";

describe("invite email", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("reads an address from the hash and ignores a bad one", () => {
    expect(parseInviteEmailHash("#email=Parent@Example.com")).toBe("parent@example.com");
    expect(parseInviteEmailHash("#email=not-an-email")).toBeNull();
    expect(parseInviteEmailHash("")).toBeNull();
  });

  it("saves a valid hash address and keeps it when a later page has no hash", () => {
    expect(rememberInviteEmailFromHash("#email=Parent@Example.com")).toBe("parent@example.com");
    expect(sessionStorage.getItem(BETA_INVITE_EMAIL_STORAGE_KEY)).toBe("parent@example.com");
    expect(rememberInviteEmailFromHash("")).toBe("parent@example.com");
    expect(readStoredInviteEmail()).toBe("parent@example.com");
  });

  it("saves a typed parent email and ignores a bad one", () => {
    expect(rememberInviteEmail("Parent@Example.com")).toBe("parent@example.com");
    expect(readStoredInviteEmail()).toBe("parent@example.com");
    expect(rememberInviteEmail("not-an-email")).toBe("parent@example.com");
    expect(sessionStorage.getItem(BETA_INVITE_EMAIL_STORAGE_KEY)).toBe("parent@example.com");
  });
});
