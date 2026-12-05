/**
 * Launchpad venture progress inside the same account payload Academy uses.
 * Device keys stay the source while a learner is playing. Cloud copies are
 * written only by the account-progress save, and only after the shared
 * consent rule allows it. Level 4 parent-approval keys are never part of
 * this copy: those live on the venture row and are written by the parent
 * decision path alone.
 */
import {
  APPROVAL_KEY_NO,
  APPROVAL_KEY_REQUESTED,
  APPROVAL_KEY_YES,
} from "@/lib/launchpad/parent-approval/config";
import { mergeLaunchpadLearnerSnapshot } from "@/lib/launchpad/learner-db/merge";
import {
  hasSeenVentureTestOnboarding,
  loadVentureTestProgress,
  markVentureTestOnboardingSeen,
  parseVentureTestProgress,
  saveVentureTestProgress,
} from "@/lib/launchpad/venture-test/venture-test-storage";
import type { VentureTestProgress } from "@/lib/launchpad/venture-test/venture-test-progress";
import type { LaunchpadAnswers } from "@/lib/launchpad/content/answers";

const VENTURE_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const PROGRESS_KEY_PREFIX = "lp-venture-test:v1:";

const APPROVAL_KEYS = new Set<string>([
  APPROVAL_KEY_REQUESTED,
  APPROVAL_KEY_YES,
  APPROVAL_KEY_NO,
]);

export type LaunchpadVentureAccountProgress = {
  progress: VentureTestProgress;
  onboardingSeen?: boolean;
};

/** One entry per venture id. Absent when this device has no Launchpad play. */
export type LaunchpadAccountProgress = Record<string, LaunchpadVentureAccountProgress>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isLaunchpadApprovalKey(key: string): boolean {
  return APPROVAL_KEYS.has(key);
}

function stripAnswerMap(answers: LaunchpadAnswers | undefined): LaunchpadAnswers | undefined {
  if (!answers) return undefined;
  const kept: Record<string, LaunchpadAnswers[string]> = {};
  for (const [key, value] of Object.entries(answers)) {
    if (isLaunchpadApprovalKey(key) || value == null) continue;
    kept[key] = value;
  }
  return Object.keys(kept).length > 0 ? kept : undefined;
}

function stripTasks(
  tasks: VentureTestProgress["tasks"],
): VentureTestProgress["tasks"] {
  if (!tasks) return undefined;
  const kept: Record<string, NonNullable<VentureTestProgress["tasks"]>[string]> = {};
  for (const [id, entry] of Object.entries(tasks)) {
    if (isLaunchpadApprovalKey(id) || !entry) continue;
    const draft = stripAnswerMap(entry.draft);
    const { draft: _dropped, ...rest } = entry;
    void _dropped;
    kept[id] = draft ? { ...rest, draft } : rest;
  }
  return Object.keys(kept).length > 0 ? kept : undefined;
}

/**
 * Drop parent-approval keys from a device or cloud progress blob.
 * The returned object only has task, answer, and completion fields.
 */
export function stripLaunchpadApprovalKeys(
  progress: VentureTestProgress,
): VentureTestProgress {
  const normalized = parseVentureTestProgress(JSON.stringify(progress));
  const answers = stripAnswerMap(normalized.answers);
  const tasks = stripTasks(normalized.tasks);
  const completedTaskIds = normalized.completedTaskIds.filter(
    (id) => !isLaunchpadApprovalKey(id),
  );
  return {
    completedTaskIds,
    ...(answers ? { answers } : {}),
    ...(tasks ? { tasks } : {}),
    ...(normalized.complete ? { complete: true } : {}),
  };
}

function ventureHasPlay(entry: LaunchpadVentureAccountProgress): boolean {
  const progress = entry.progress;
  return (
    entry.onboardingSeen === true ||
    progress.complete === true ||
    progress.completedTaskIds.length > 0 ||
    Object.keys(progress.answers ?? {}).length > 0 ||
    Object.keys(progress.tasks ?? {}).length > 0
  );
}

export function hasLaunchpadAccountProgress(
  progress: LaunchpadAccountProgress | null | undefined,
): boolean {
  if (!progress) return false;
  return Object.values(progress).some(ventureHasPlay);
}

function sanitizeEntry(entry: LaunchpadVentureAccountProgress): LaunchpadVentureAccountProgress | null {
  const progress = stripLaunchpadApprovalKeys(entry.progress);
  const next: LaunchpadVentureAccountProgress = {
    progress,
    ...(entry.onboardingSeen ? { onboardingSeen: true } : {}),
  };
  return ventureHasPlay(next) ? next : null;
}

function snapshotOf(entry: LaunchpadVentureAccountProgress, stamp: string) {
  const progress = stripLaunchpadApprovalKeys(entry.progress);
  const answerUpdatedAt: Record<string, string> = {};
  for (const key of Object.keys(progress.answers ?? {})) {
    if (!isLaunchpadApprovalKey(key)) answerUpdatedAt[key] = stamp;
  }
  const taskUpdatedAt: Record<string, string> = {};
  for (const id of Object.keys(progress.tasks ?? {})) {
    if (!isLaunchpadApprovalKey(id)) taskUpdatedAt[id] = stamp;
  }
  return {
    progress,
    onboardingSeen: entry.onboardingSeen === true,
    answerUpdatedAt,
    taskUpdatedAt,
  };
}

/**
 * Union of venture play. Completed tasks are never dropped.
 * When both sides have the same answer, the right-hand copy wins so the
 * live device is not replaced by an older cloud row during a restore.
 */
export function mergeLaunchpadAccountProgress(
  left: LaunchpadAccountProgress | null | undefined,
  right: LaunchpadAccountProgress | null | undefined,
): LaunchpadAccountProgress | null {
  const ids = new Set([
    ...Object.keys(left ?? {}),
    ...Object.keys(right ?? {}),
  ]);
  const merged: LaunchpadAccountProgress = {};
  for (const id of ids) {
    if (!VENTURE_ID_RE.test(id)) continue;
    const a = left?.[id];
    const b = right?.[id];
    if (!a && !b) continue;
    if (!b && a) {
      const kept = sanitizeEntry(a);
      if (kept) merged[id] = kept;
      continue;
    }
    if (!a && b) {
      const kept = sanitizeEntry(b);
      if (kept) merged[id] = kept;
      continue;
    }
    if (!a || !b) continue;
    const combined = mergeLaunchpadLearnerSnapshot(
      snapshotOf(a, "1970-01-01T00:00:00.000Z"),
      snapshotOf(b, "9999-01-01T00:00:00.000Z"),
    );
    const kept = sanitizeEntry({
      progress: combined.progress,
      onboardingSeen: a.onboardingSeen === true || b.onboardingSeen === true,
    });
    if (kept) merged[id] = kept;
  }
  return Object.keys(merged).length > 0 ? merged : null;
}

function entryFromUnknown(value: unknown): LaunchpadVentureAccountProgress | null {
  if (!isRecord(value)) return null;
  const rawProgress = value.progress ?? value;
  if (!isRecord(rawProgress) && !Array.isArray(rawProgress)) return null;
  let progress: VentureTestProgress;
  try {
    progress = parseVentureTestProgress(JSON.stringify(value.progress ?? value));
  } catch {
    return null;
  }
  const onboardingSeen = value.onboardingSeen === true || value.onboarding_seen === true;
  return sanitizeEntry({ progress, ...(onboardingSeen ? { onboardingSeen: true } : {}) });
}

/** Accepts the account-payload field. Approval keys are removed. */
export function parseLaunchpadAccountProgress(value: unknown): LaunchpadAccountProgress | null {
  if (typeof value === "string") {
    try {
      return parseLaunchpadAccountProgress(JSON.parse(value));
    } catch {
      return null;
    }
  }
  if (!isRecord(value)) return null;
  const parsed: LaunchpadAccountProgress = {};
  for (const [id, entry] of Object.entries(value)) {
    if (!VENTURE_ID_RE.test(id) || isLaunchpadApprovalKey(id)) continue;
    const clean = entryFromUnknown(entry);
    if (clean) parsed[id] = clean;
  }
  return Object.keys(parsed).length > 0 ? parsed : null;
}

function ventureIdFromStorageKey(key: string): string | null {
  if (!key.startsWith(PROGRESS_KEY_PREFIX)) return null;
  const rest = key.slice(PROGRESS_KEY_PREFIX.length);
  if (rest.includes(":")) return null;
  return VENTURE_ID_RE.test(rest) ? rest : null;
}

/** Read every venture saved on this device. Returns null when there is none. */
export function readLaunchpadAccountProgress(): LaunchpadAccountProgress | null {
  if (typeof window === "undefined") return null;
  const found: LaunchpadAccountProgress = {};
  try {
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (!key) continue;
      const ventureId = ventureIdFromStorageKey(key);
      if (!ventureId) continue;
      const progress = stripLaunchpadApprovalKeys(loadVentureTestProgress(ventureId));
      const onboardingSeen = hasSeenVentureTestOnboarding(ventureId);
      const entry = sanitizeEntry({
        progress,
        ...(onboardingSeen ? { onboardingSeen: true } : {}),
      });
      if (entry) found[ventureId] = entry;
    }
  } catch {
    return Object.keys(found).length > 0 ? found : null;
  }
  return Object.keys(found).length > 0 ? found : null;
}

/**
 * Write restored venture progress back to the device keys the screens read.
 * Does not touch parent-approval columns. A venture missing from the payload
 * is left as it is.
 */
export function applyLaunchpadAccountProgress(
  progress: LaunchpadAccountProgress | null | undefined,
): void {
  if (typeof window === "undefined" || !progress) return;
  for (const [ventureId, entry] of Object.entries(progress)) {
    if (!VENTURE_ID_RE.test(ventureId)) continue;
    const clean = sanitizeEntry(entry);
    if (!clean) continue;
    saveVentureTestProgress(ventureId, clean.progress);
    if (clean.onboardingSeen) markVentureTestOnboardingSeen(ventureId);
  }
}
