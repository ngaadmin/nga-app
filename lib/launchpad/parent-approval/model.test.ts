import { describe, expect, it } from "vitest";
import { copyMatrix } from "@/constants/copyMatrix";
import {
  APPROVAL_KEY_NO,
  APPROVAL_KEY_REQUESTED,
  APPROVAL_KEY_YES,
  PARENT_APPROVAL_GATED_BRONZE_ID,
} from "@/lib/launchpad/parent-approval/config";
import {
  isVentureId,
  launchpadParentStopRequired,
  launchpadStopNeedsParentEmail,
  learnerApprovalGate,
  NO_APPROVAL_GATE,
  parentApprovalRequestedAt,
  parentApprovalStatus,
  withApprovalDecision,
  withApprovalRequested,
} from "@/lib/launchpad/parent-approval/model";
import { salesDoors } from "@/lib/launchpad/content/sales/screens";

const T1 = "2026-11-18T10:00:00.000Z";
const T2 = "2026-11-18T11:00:00.000Z";
const T3 = "2026-11-18T12:00:00.000Z";

describe("parentApprovalStatus", () => {
  it("is none for an empty or missing map", () => {
    expect(parentApprovalStatus(null)).toBe("none");
    expect(parentApprovalStatus(undefined)).toBe("none");
    expect(parentApprovalStatus({})).toBe("none");
    expect(parentApprovalStatus({ "l1-s1": T1 })).toBe("none");
  });

  it("is pending once requested", () => {
    expect(parentApprovalStatus({ [APPROVAL_KEY_REQUESTED]: T1 })).toBe("pending");
  });

  it("is declined after a not now and approved after a yes", () => {
    expect(parentApprovalStatus({ [APPROVAL_KEY_REQUESTED]: T1, [APPROVAL_KEY_NO]: T2 })).toBe("declined");
    expect(parentApprovalStatus({ [APPROVAL_KEY_REQUESTED]: T1, [APPROVAL_KEY_YES]: T2 })).toBe("approved");
  });

  it("lets the parent change a not now to a yes, and the latest answer wins", () => {
    expect(
      parentApprovalStatus({ [APPROVAL_KEY_REQUESTED]: T1, [APPROVAL_KEY_NO]: T2, [APPROVAL_KEY_YES]: T3 }),
    ).toBe("approved");
  });

  it("ignores values that are not timestamps", () => {
    expect(parentApprovalStatus({ [APPROVAL_KEY_REQUESTED]: "soon" })).toBe("none");
    expect(parentApprovalStatus({ [APPROVAL_KEY_YES]: 5 })).toBe("none");
  });
});

describe("approval updates", () => {
  it("requests once and keeps unrelated milestones", () => {
    const first = withApprovalRequested({ "l1-s1": T1 }, T2);
    expect(first).toEqual({ "l1-s1": T1, [APPROVAL_KEY_REQUESTED]: T2 });
    const again = withApprovalRequested(first, T3);
    expect(parentApprovalRequestedAt(again)).toBe(T2);
  });

  it("records a decision against the request", () => {
    const yes = withApprovalDecision({ [APPROVAL_KEY_REQUESTED]: T1 }, "yes", T2);
    expect(parentApprovalStatus(yes)).toBe("approved");
    const no = withApprovalDecision({ [APPROVAL_KEY_REQUESTED]: T1 }, "no", T2);
    expect(parentApprovalStatus(no)).toBe("declined");
  });

  it("validates venture ids", () => {
    expect(isVentureId("dog-walking")).toBe(true);
    expect(isVentureId("Dog Walking")).toBe(false);
    expect(isVentureId(undefined)).toBe(false);
  });
});

describe("the stop sits in front of Tell people about it", () => {
  it("gates the Level 4 door named in the sales content", () => {
    const ids = salesDoors().map((door) => door.id);
    expect(ids).toContain(PARENT_APPROVAL_GATED_BRONZE_ID);
    expect(PARENT_APPROVAL_GATED_BRONZE_ID).toBe("l4-s1-b4");
    expect(salesDoors().find((door) => door.id === PARENT_APPROVAL_GATED_BRONZE_ID)?.title).toBe("Tell people about it");
  });
});

describe("approval copy rules", () => {
  const strings: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") strings.push(value);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(copyMatrix.launchpadParentApproval);

  it("has copy", () => {
    expect(strings.length).toBeGreaterThan(10);
  });

  it("uses no em dashes, banned words or level medal words", () => {
    for (const text of strings) {
      expect(text).not.toMatch(/[\u2014\u2013]/);
      expect(text).not.toMatch(/\bNGA\b/);
      expect(text).not.toMatch(/\b(lego|xp)\b/i);
      expect(text).not.toMatch(/\b(bronze|silver|gold)\b/i);
    }
  });

  it("uses US spelling", () => {
    for (const text of strings) {
      expect(text).not.toMatch(/\b(colour|favourite|organis|centre|programme)/i);
    }
  });
});

describe("launchpadParentStopRequired (age bucket)", () => {
  it("enforces the stop for under 13 and teens", () => {
    expect(launchpadParentStopRequired("under_13")).toBe(true);
    expect(launchpadParentStopRequired("teen_13_17")).toBe(true);
  });

  it("skips the stop for an adult", () => {
    expect(launchpadParentStopRequired("adult_18_plus")).toBe(false);
  });

  it("fails closed when the bucket is null or missing", () => {
    expect(launchpadParentStopRequired(null)).toBe(true);
    expect(launchpadParentStopRequired(undefined)).toBe(true);
  });

  it("skips a 16-17 learner when parent_approval_required is false", () => {
    expect(launchpadParentStopRequired("teen_13_17", false)).toBe(false);
  });

  it("still stops a 16-17 learner when the flag is true or missing", () => {
    expect(launchpadParentStopRequired("teen_13_17", true)).toBe(true);
    expect(launchpadParentStopRequired("teen_13_17", null)).toBe(true);
    expect(launchpadParentStopRequired("teen_13_17")).toBe(true);
  });

  it("still stops under 16 and a missing bucket when the flag is false", () => {
    expect(launchpadParentStopRequired("under_13", false)).toBe(true);
    expect(launchpadParentStopRequired(null, false)).toBe(true);
    expect(launchpadParentStopRequired(undefined, false)).toBe(true);
  });

  it("still skips an adult whatever the flag says", () => {
    expect(launchpadParentStopRequired("adult_18_plus", false)).toBe(false);
    expect(launchpadParentStopRequired("adult_18_plus", true)).toBe(false);
    expect(launchpadParentStopRequired("adult_18_plus", null)).toBe(false);
  });
});

describe("launchpadStopNeedsParentEmail", () => {
  it("asks a teen with no parent for an email", () => {
    expect(launchpadStopNeedsParentEmail("teen_13_17", false)).toBe(true);
  });

  it("asks for an email when under 13 has no linked parent", () => {
    expect(launchpadStopNeedsParentEmail("under_13", false)).toBe(true);
  });

  it("waits on the parent hub once a parent is linked", () => {
    expect(launchpadStopNeedsParentEmail("teen_13_17", true)).toBe(false);
    expect(launchpadStopNeedsParentEmail("under_13", true)).toBe(false);
    expect(launchpadStopNeedsParentEmail(null, true)).toBe(false);
  });

  it("asks for an email when the bucket is missing and no parent is linked", () => {
    expect(launchpadStopNeedsParentEmail(null, false)).toBe(true);
  });
});

describe("learnerApprovalGate (hard stop)", () => {
  it("does not let a learner with no linked parent skip the stop, and sends nothing", () => {
    const gate = learnerApprovalGate(false, null);
    expect(gate.view).toEqual({ applies: true, status: "pending", needsParentEmail: false });
    expect(gate.needsRequest).toBe(false);
    // Even a stored yes does not open the door when no parent is linked.
    expect(learnerApprovalGate(false, { [APPROVAL_KEY_REQUESTED]: T1, [APPROVAL_KEY_YES]: T2 }).view.status).toBe("pending");
    expect(gate.view).not.toEqual(NO_APPROVAL_GATE);
  });

  it("asks a linked parent once, then follows their answer", () => {
    expect(learnerApprovalGate(true, null)).toEqual({
      view: { applies: true, status: "none", needsParentEmail: false },
      needsRequest: true,
    });
    expect(learnerApprovalGate(true, { [APPROVAL_KEY_REQUESTED]: T1 })).toEqual({
      view: { applies: true, status: "pending", needsParentEmail: false },
      needsRequest: false,
    });
    expect(learnerApprovalGate(true, { [APPROVAL_KEY_REQUESTED]: T1, [APPROVAL_KEY_YES]: T2 }).view.status).toBe("approved");
    expect(learnerApprovalGate(true, { [APPROVAL_KEY_REQUESTED]: T1, [APPROVAL_KEY_NO]: T2 }).view.status).toBe("declined");
  });
});
