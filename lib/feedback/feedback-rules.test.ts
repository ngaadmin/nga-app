import { describe, expect, it } from "vitest";
import {
  normalizeFeedbackPath,
  parseFeedbackBody,
  resolveFeedbackVisibility,
  type FeedbackSessionInput,
} from "@/lib/feedback/feedback-rules";

const parent: FeedbackSessionInput = {
  accessMode: "registered",
  accountRole: "parent_master",
  learnerEmail: "Parent@Example.com",
};
const teacher: FeedbackSessionInput = {
  accessMode: "registered",
  accountRole: "teacher",
  isTeacher: true,
  email: "teacher@example.com",
};
const learner: FeedbackSessionInput = {
  accessMode: "registered",
  accountRole: "child",
  parentEmail: "parent@example.com",
};
const guest: FeedbackSessionInput = { accessMode: "guest" };

describe("resolveFeedbackVisibility", () => {
  it("shows on the front door for a visitor with no session, email blank", () => {
    expect(resolveFeedbackVisibility(null, "/")).toEqual({ show: true, email: "" });
  });

  it("shows on sign-in, sign-up and privacy for a visitor", () => {
    for (const path of ["/onboarding/sign-in", "/onboarding/sign-up", "/privacy"]) {
      expect(resolveFeedbackVisibility(null, path).show).toBe(true);
    }
  });

  it("hides inside the dashboard with no session", () => {
    expect(resolveFeedbackVisibility(null, "/dashboard/parent").show).toBe(false);
  });

  it("shows for a guest on the front door but never inside the dashboard", () => {
    expect(resolveFeedbackVisibility(guest, "/")).toEqual({ show: true, email: "" });
    expect(resolveFeedbackVisibility(guest, "/dashboard/academy").show).toBe(false);
  });

  it("shows for a parent everywhere except lessons, pre-filling their email", () => {
    expect(resolveFeedbackVisibility(parent, "/dashboard/parent")).toEqual({
      show: true,
      email: "parent@example.com",
    });
    expect(resolveFeedbackVisibility(parent, "/dashboard/academy").show).toBe(true);
    expect(
      resolveFeedbackVisibility(parent, "/dashboard/academy/lesson/101").show,
    ).toBe(false);
  });

  it("shows for a teacher", () => {
    expect(resolveFeedbackVisibility(teacher, "/dashboard/class")).toEqual({
      show: true,
      email: "teacher@example.com",
    });
  });

  it("never shows for a signed-in learner, and never exposes their email", () => {
    for (const path of ["/", "/dashboard/academy", "/dashboard/parent", "/onboarding/sign-in"]) {
      expect(resolveFeedbackVisibility(learner, path)).toEqual({
        show: false,
        email: "",
      });
    }
  });
});

describe("normalizeFeedbackPath", () => {
  it("keeps the route and drops query and hash", () => {
    expect(normalizeFeedbackPath("/dashboard/parent?tab=x#top")).toBe("/dashboard/parent");
  });
  it("rejects non-routes", () => {
    expect(normalizeFeedbackPath("https://evil.example/")).toBeNull();
    expect(normalizeFeedbackPath("//evil.example")).toBeNull();
    expect(normalizeFeedbackPath("dashboard")).toBeNull();
    expect(normalizeFeedbackPath(42)).toBeNull();
    expect(normalizeFeedbackPath(`/${"a".repeat(250)}`)).toBeNull();
  });
});

describe("parseFeedbackBody", () => {
  it("accepts a page only", () => {
    expect(parseFeedbackBody({ pagePath: "/" })).toEqual({
      ok: true,
      value: { pagePath: "/", email: null, message: null },
    });
  });
  it("trims and lowercases the email and trims the message", () => {
    expect(
      parseFeedbackBody({ pagePath: "/x", email: " A@B.co ", message: "  hi  " }),
    ).toEqual({ ok: true, value: { pagePath: "/x", email: "a@b.co", message: "hi" } });
  });
  it("rejects a bad email, a bad page and an over-long message", () => {
    expect(parseFeedbackBody({ pagePath: "/", email: "nope" }).ok).toBe(false);
    expect(parseFeedbackBody({ pagePath: "x" }).ok).toBe(false);
    expect(parseFeedbackBody({ pagePath: "/", message: "a".repeat(2001) }).ok).toBe(false);
    expect(parseFeedbackBody(null).ok).toBe(false);
  });
});
