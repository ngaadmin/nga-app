import {
  APPROVAL_KEY_NO,
  APPROVAL_KEY_REQUESTED,
  APPROVAL_KEY_YES,
} from "@/lib/launchpad/parent-approval/config";
import {
  level4NeedsParentEmail,
  level4ParentStopForBucket,
  parseAgeBucket,
  type AgeBucket,
} from "@/lib/onboarding/age-bucket";

/** none: not asked yet. pending: asked, no answer. approved / declined: parent answered. */
export type ParentApprovalStatus = "none" | "pending" | "approved" | "declined";

export type ParentApprovalMilestones = Record<string, unknown> | null | undefined;

function stamp(map: ParentApprovalMilestones, key: string): number | null {
  const raw = map && typeof map === "object" ? (map as Record<string, unknown>)[key] : null;
  if (typeof raw !== "string") return null;
  const time = Date.parse(raw);
  return Number.isNaN(time) ? null : time;
}

/**
 * Status from the milestone map. The latest parent answer wins, so a parent
 * can change a "not now" to a yes. A yes can't be undone from the learner side.
 */
export function parentApprovalStatus(map: ParentApprovalMilestones): ParentApprovalStatus {
  const requested = stamp(map, APPROVAL_KEY_REQUESTED);
  const yes = stamp(map, APPROVAL_KEY_YES);
  const no = stamp(map, APPROVAL_KEY_NO);
  if (yes !== null && (no === null || yes >= no)) return "approved";
  if (no !== null) return "declined";
  if (requested !== null) return "pending";
  return "none";
}

/** Date the request was sent, or null. */
export function parentApprovalRequestedAt(map: ParentApprovalMilestones): string | null {
  const raw = map && typeof map === "object" ? (map as Record<string, unknown>)[APPROVAL_KEY_REQUESTED] : null;
  return typeof raw === "string" && !Number.isNaN(Date.parse(raw)) ? raw : null;
}

/** Map after the learner reaches the stop. Does not overwrite an earlier request. */
export function withApprovalRequested(map: ParentApprovalMilestones, nowIso: string): Record<string, unknown> {
  const base = { ...(map && typeof map === "object" ? map : {}) } as Record<string, unknown>;
  if (stamp(map, APPROVAL_KEY_REQUESTED) === null) base[APPROVAL_KEY_REQUESTED] = nowIso;
  return base;
}

/** Map after the parent answers. */
export function withApprovalDecision(
  map: ParentApprovalMilestones,
  decision: "yes" | "no",
  nowIso: string,
): Record<string, unknown> {
  const base = withApprovalRequested(map, nowIso);
  base[decision === "yes" ? APPROVAL_KEY_YES : APPROVAL_KEY_NO] = nowIso;
  return base;
}

/** True when the venture id is a plain blueprint id. */
export function isVentureId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
}

/** What the learner's screen needs. */
export type LearnerApprovalGateView = {
  /**
   * False for guests, non-learners, adults, and 16-17 learners whose
   * `parent_approval_required` flag is false. True when the stop is enforced,
   * including a learner with no linked parent.
   */
  applies: boolean;
  status: ParentApprovalStatus;
  /**
   * True when no parent is linked yet. The stop asks for a parent email
   * instead of saying a Parent Hub message was sent.
   */
  needsParentEmail: boolean;
};

export const NO_APPROVAL_GATE: LearnerApprovalGateView = {
  applies: false,
  status: "none",
  needsParentEmail: false,
};

/**
 * Level 4 stop from profiles.age_bucket, plus the stored approval flag.
 * Adults skip it. A 16-17 learner (`teen_13_17`) also skips when
 * `parent_approval_required` is false, and no parent request is sent.
 * Under 16 and a missing flag still stop. A missing bucket still stops,
 * even when the flag is false. Birth year is not an input.
 * The age-bucket rules in `level4ParentStopForBucket` stay as they are.
 */
export function launchpadParentStopRequired(
  bucket: AgeBucket | null | undefined,
  parentApprovalRequired?: boolean | null,
): boolean {
  if (!level4ParentStopForBucket(bucket)) return false;
  if (bucket === "teen_13_17" && parentApprovalRequired === false) return false;
  return true;
}

/** A learner with no linked parent is asked for a parent email on this stop. */
export function launchpadStopNeedsParentEmail(
  bucket: AgeBucket | null | undefined,
  hasLinkedParent: boolean,
): boolean {
  return level4NeedsParentEmail(bucket, hasLinkedParent);
}

export function readAgeBucket(value: unknown): AgeBucket | null {
  return parseAgeBucket(value);
}

/**
 * The gate for a signed-in active learner who still needs the stop.
 * Age and the stored flag are decided by {@link launchpadParentStopRequired} before
 * this runs. The stop is a hard stop, so a learner with no linked parent does
 * NOT skip it: they see the waiting screen (fail closed) and nothing is written,
 * unless {@link launchpadStopNeedsParentEmail} is asking for a parent email.
 * `needsRequest` is true only when a linked parent should be sent the request now.
 */
export function learnerApprovalGate(
  hasLinkedParent: boolean,
  map: ParentApprovalMilestones,
): { view: LearnerApprovalGateView; needsRequest: boolean } {
  if (!hasLinkedParent) {
    return {
      view: { applies: true, status: "pending", needsParentEmail: false },
      needsRequest: false,
    };
  }
  const status = parentApprovalStatus(map);
  return {
    view: { applies: true, status, needsParentEmail: false },
    needsRequest: status === "none",
  };
}
