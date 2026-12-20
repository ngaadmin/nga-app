import { describe, expect, it } from "vitest";
import {
  feedbackAttributionEmail,
  feedbackAttributionUserId,
  normalizeFeedbackPath,
  parseFeedbackBody,
  resolveFeedbackVisibility,
  type FeedbackSessionInput,
} from "@/lib/feedback/feedback-rules";

const parent: FeedbackSessionInput = { accessMode: "registered" };
const teacher: FeedbackSessionInput = { accessMode: "registered" };
const learner = {
  accessMode: "registered" as const,
  accountRole: "child" as const,
  learnerEmail: "kid@example.com",
  parentEmail: "parent@example.com",
};
const guest: FeedbackSessionInput = { accessMode: "guest" };

const screens = [
  "/",
  "/onboarding/sign-in",
  "/onboarding/sign-up",
  "/onboarding/save",
  "/privacy",
  "/beta/terms",
  "/school",
  "/dashboard/academy",
  "/dashboard/academy/lesson/101",
  "/dashboard/parent",
  "/dashboard/vault",
  "/dashboard/launchpad",
];

describe("resolveFeedbackVisibility", () => {
  it("shows on every screen for visitors, guests, parents, teachers, and learners", () => {
    for (const session of [null, guest, parent, teacher, learner]) {
      for (const path of screens) {
        expect(resolveFeedbackVisibility(session, path)).toEqual({ show: true });
      }
    }
  });

  it("hides on the start page and the wrap-up survey", () => {
    for (const path of [
      "/beta/start",
      "/beta/start/",
      "/beta/start?step=2",
      "/beta/start/?step=2",
      "/beta/start?step=2#email=parent%40example.com",
      "/beta/survey",
      "/beta/survey/",
      "/beta/survey?done=1",
      "https://preview.example/beta/start?step=3",
    ]) {
      expect(resolveFeedbackVisibility(null, path)).toEqual({ show: false });
      expect(resolveFeedbackVisibility(learner, path).show).toBe(false);
    }
  });

  it("does not put a learner email on the visibility result", () => {
    const result = resolveFeedbackVisibility(learner, "/dashboard/academy/lesson/101");
    expect(result).not.toHaveProperty("email");
    expect(JSON.stringify(result)).not.toContain("kid@example.com");
  });

  it("hides only when there is no path", () => {
    expect(resolveFeedbackVisibility(null, "")).toEqual({ show: false });
    expect(resolveFeedbackVisibility(learner, "").show).toBe(false);
  });
});

describe("feedback attribution", () => {
  it("stores a parent or teacher id, and never a learner id", () => {
    expect(
      feedbackAttributionUserId({
        actorId: "parent-1",
        role: "parent_master",
        parentId: null,
      }),
    ).toBe("parent-1");
    expect(
      feedbackAttributionUserId({
        actorId: "teacher-1",
        role: "teacher",
        parentId: null,
      }),
    ).toBe("teacher-1");
    expect(
      feedbackAttributionUserId({
        actorId: "kid-1",
        role: "child",
        parentId: "parent-1",
      }),
    ).toBe("parent-1");
  });

  it("stores null for a guest and for a learner with no other parent", () => {
    expect(
      feedbackAttributionUserId({ actorId: null, role: null, parentId: null }),
    ).toBeNull();
    expect(
      feedbackAttributionUserId({ actorId: "kid-1", role: "child", parentId: null }),
    ).toBeNull();
    expect(
      feedbackAttributionUserId({
        actorId: "kid-1",
        role: "child",
        parentId: "kid-1",
      }),
    ).toBeNull();
  });

  it("uses the parent account email for a learner and ignores anything they typed", () => {
    expect(
      feedbackAttributionEmail({
        role: "child",
        submittedEmail: "kid@example.com",
        accountEmail: "Parent@Home.com",
        storedUserId: "parent-1",
      }),
    ).toBe("parent@home.com");
    expect(
      feedbackAttributionEmail({
        role: "child",
        submittedEmail: "kid@example.com",
        accountEmail: "parent@home.com",
        storedUserId: null,
      }),
    ).toBeNull();
  });

  it("tags a parent or teacher with their account email and ignores a typed address", () => {
    expect(
      feedbackAttributionEmail({
        role: "parent_master",
        submittedEmail: "typed@example.com",
        accountEmail: "account@example.com",
        storedUserId: "parent-1",
      }),
    ).toBe("account@example.com");
    expect(
      feedbackAttributionEmail({
        role: "teacher",
        submittedEmail: null,
        accountEmail: "Teacher@Example.com",
        storedUserId: "teacher-1",
      }),
    ).toBe("teacher@example.com");
  });

  it("uses a guest submitted email when present", () => {
    expect(
      feedbackAttributionEmail({
        role: null,
        submittedEmail: "guest@example.com",
        accountEmail: "ignored@example.com",
        storedUserId: null,
      }),
    ).toBe("guest@example.com");
    expect(
      feedbackAttributionEmail({
        role: null,
        submittedEmail: null,
        accountEmail: null,
        storedUserId: null,
      }),
    ).toBeNull();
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
      value: { pagePath: "/", email: null, message: null, category: null, viewport: null },
    });
  });
  it("trims and lowercases the email and trims the message", () => {
    expect(
      parseFeedbackBody({ pagePath: "/x", email: " A@B.co ", message: "  hi  " }),
    ).toEqual({
      ok: true,
      value: { pagePath: "/x", email: "a@b.co", message: "hi", category: null, viewport: null },
    });
  });
  it("rejects a bad email, a bad page and an over-long message", () => {
    expect(parseFeedbackBody({ pagePath: "/", email: "nope" }).ok).toBe(false);
    expect(parseFeedbackBody({ pagePath: "x" }).ok).toBe(false);
    expect(parseFeedbackBody({ pagePath: "/", message: "a".repeat(2001) }).ok).toBe(false);
    expect(parseFeedbackBody(null).ok).toBe(false);
  });
  it("keeps a known category and a viewport, and drops a bad viewport", () => {
    expect(
      parseFeedbackBody({ pagePath: "/", category: "idea", viewport: "390x844" }),
    ).toEqual({
      ok: true,
      value: {
        pagePath: "/",
        email: null,
        message: null,
        category: "idea",
        viewport: "390x844",
      },
    });
    expect(parseFeedbackBody({ pagePath: "/", category: "nope" }).ok).toBe(false);
    expect(parseFeedbackBody({ pagePath: "/", viewport: "wide" }).ok).toBe(true);
  });
});
