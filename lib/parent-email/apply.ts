import { PARENT_EMAIL_RESEND_COOLDOWN_MS, resendReadyAt } from "@/lib/parent-email/cooldown";
import {
  clearedPasswordAttempts,
  nextFailedPasswordAttempt,
  passwordChangeLocked,
  type PasswordAttemptState,
} from "@/lib/parent-email/password-attempts";
import type { ParentEmailStatus } from "@/lib/parent-email/bounce";
import { normalizeEmailAddress } from "@/lib/validation/email";

export type ReachMode = "parent" | "invite";

export type ReachContext = {
  mode: ReachMode;
  parentId: string | null;
  childId: string;
  currentEmail: string | null;
  childAuthEmail: string | null;
  status: ParentEmailStatus | "ask";
  failedTries: number;
  lockedUntil: string | null;
  lastSentAt: string | null;
};

export type ParentEmailSubmitResult =
  | {
      ok: true;
      status: ParentEmailStatus;
      resendAvailableAt: string | null;
      notice: "saved" | "saved_send_failed" | "same_verified";
    }
  | {
      ok: false;
      error: "format" | "password" | "locked" | "taken" | "unavailable" | "own_email" | "cooldown" | "send_failed";
      resendAvailableAt?: string | null;
      attempts?: PasswordAttemptState;
    };

export type ParentEmailResendResult =
  | { ok: true; status: ParentEmailStatus; resendAvailableAt: string }
  | {
      ok: false;
      error: "cooldown" | "send_failed" | "unavailable" | "locked";
      resendAvailableAt?: string | null;
    };

type SendResult = { ok: boolean; emailId?: string };

export type ParentEmailDeps = {
  now: () => number;
  load: () => Promise<ReachContext | null>;
  checkPassword: (email: string, password: string) => Promise<boolean>;
  emailTaken: (email: string, parentId: string) => Promise<boolean>;
  updateLoginEmail: (parentId: string, email: string) => Promise<boolean>;
  save: (
    ctx: ReachContext,
    patch: {
      email: string;
      status: ParentEmailStatus;
      lastSentAt: string | null;
      clearAttempts: boolean;
      attempts?: PasswordAttemptState;
    },
  ) => Promise<boolean>;
  send: (ctx: ReachContext, email: string) => Promise<SendResult>;
};

function attemptsOf(ctx: ReachContext): PasswordAttemptState {
  return { failedTries: ctx.failedTries, lockedUntil: ctx.lockedUntil };
}

function readyIso(nowMs: number): string {
  return new Date(nowMs + PARENT_EMAIL_RESEND_COOLDOWN_MS).toISOString();
}

export async function applyParentEmailSubmit(
  deps: ParentEmailDeps,
  input: { email: string; parentPassword?: string },
): Promise<ParentEmailSubmitResult> {
  const ctx = await deps.load();
  if (!ctx) return { ok: false, error: "unavailable" };
  const nowMs = deps.now();
  if (passwordChangeLocked(attemptsOf(ctx), nowMs)) {
    return { ok: false, error: "locked" };
  }
  const email = normalizeEmailAddress(input.email);
  if (!email) return { ok: false, error: "format" };

  if (ctx.mode === "parent") {
    const password = input.parentPassword ?? "";
    const current = ctx.currentEmail?.trim().toLowerCase() ?? "";
    if (!current) return { ok: false, error: "unavailable" };
    const matches = password.length > 0 && (await deps.checkPassword(current, password));
    if (!matches) {
      const attempts = nextFailedPasswordAttempt(attemptsOf(ctx), nowMs);
      await deps.save(ctx, {
        email: current,
        status: ctx.status === "ask" ? "unverified" : ctx.status,
        lastSentAt: ctx.lastSentAt,
        clearAttempts: false,
        attempts,
      });
      return { ok: false, error: attempts.justLocked ? "locked" : "password", attempts };
    }
    if (email === current && ctx.status === "verified") {
      await deps.save(ctx, {
        email: current,
        status: "verified",
        lastSentAt: ctx.lastSentAt,
        clearAttempts: true,
      });
      return { ok: true, status: "verified", resendAvailableAt: null, notice: "same_verified" };
    }
    if (email !== current && ctx.parentId && (await deps.emailTaken(email, ctx.parentId))) {
      return { ok: false, error: "taken" };
    }
    if (email !== current && ctx.parentId) {
      const updated = await deps.updateLoginEmail(ctx.parentId, email);
      if (!updated) return { ok: false, error: "unavailable" };
    }
    const sent = await deps.send({ ...ctx, currentEmail: email }, email);
    const saved = await deps.save(ctx, {
      email,
      status: "unverified",
      lastSentAt: sent.ok ? new Date(nowMs).toISOString() : ctx.lastSentAt,
      clearAttempts: true,
    });
    if (!saved && email !== current && ctx.parentId && current) {
      await deps.updateLoginEmail(ctx.parentId, current);
      return { ok: false, error: "unavailable" };
    }
    return {
      ok: true,
      status: "unverified",
      resendAvailableAt: sent.ok ? readyIso(nowMs) : null,
      notice: sent.ok ? "saved" : "saved_send_failed",
    };
  }

  const childEmail = ctx.childAuthEmail?.trim().toLowerCase() ?? "";
  if (childEmail && email === childEmail) {
    if (!ctx.currentEmail) return { ok: false, error: "own_email" };
    const attempts = nextFailedPasswordAttempt(attemptsOf(ctx), nowMs);
    await deps.save(ctx, {
      email: ctx.currentEmail,
      status: ctx.status === "ask" ? "unverified" : ctx.status,
      lastSentAt: ctx.lastSentAt,
      clearAttempts: false,
      attempts,
    });
    return { ok: false, error: attempts.justLocked ? "locked" : "own_email", attempts };
  }
  const ready = resendReadyAt(ctx.lastSentAt, nowMs);
  if (ready) {
    return { ok: false, error: "cooldown", resendAvailableAt: new Date(ready).toISOString() };
  }
  const attempts = nextFailedPasswordAttempt(attemptsOf(ctx), nowMs);
  const sent = await deps.send(ctx, email);
  if (!sent.ok) {
    await deps.save(ctx, {
      email: ctx.currentEmail ?? email,
      status: ctx.status === "ask" ? "unverified" : ctx.status,
      lastSentAt: ctx.lastSentAt,
      clearAttempts: false,
      attempts,
    });
    return { ok: false, error: "send_failed", attempts };
  }
  await deps.save(ctx, {
    email,
    status: "unverified",
    lastSentAt: new Date(nowMs).toISOString(),
    clearAttempts: false,
    attempts,
  });
  return {
    ok: true,
    status: "unverified",
    resendAvailableAt: readyIso(nowMs),
    notice: "saved",
  };
}

export async function applyParentEmailResend(deps: ParentEmailDeps): Promise<ParentEmailResendResult> {
  const ctx = await deps.load();
  if (!ctx) return { ok: false, error: "unavailable" };
  const email = ctx.currentEmail?.trim().toLowerCase() ?? "";
  if (!email || ctx.status === "ask") return { ok: false, error: "unavailable" };
  const nowMs = deps.now();
  const ready = resendReadyAt(ctx.lastSentAt, nowMs);
  if (ready) {
    return { ok: false, error: "cooldown", resendAvailableAt: new Date(ready).toISOString() };
  }
  const sent = await deps.send(ctx, email);
  if (!sent.ok) return { ok: false, error: "send_failed" };
  const status: ParentEmailStatus = ctx.status === "verified" ? "verified" : "unverified";
  const saved = await deps.save(ctx, {
    email,
    status,
    lastSentAt: new Date(nowMs).toISOString(),
    clearAttempts: false,
  });
  if (!saved) return { ok: false, error: "unavailable" };
  return { ok: true, status, resendAvailableAt: readyIso(nowMs) };
}

export { clearedPasswordAttempts };
