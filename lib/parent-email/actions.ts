"use server";

import {
  consentRequestExpiresAt,
  generateOpaqueConsentToken,
  hashConsentToken,
} from "@/lib/auth/consent-request-token";
import { copyMatrix } from "@/constants/copyMatrix";
import { sendOnboardingEmail } from "@/lib/email/resend-client";
import { PARENT_EMAIL_RESEND_COOLDOWN_MS, resendReadyAt } from "@/lib/parent-email/cooldown";
import {
  nextFailedPasswordAttempt,
  passwordChangeLocked,
} from "@/lib/parent-email/password-attempts";
import {
  generateParentEmailToken,
  hashParentEmailToken,
  PARENT_EMAIL_TOKEN_TTL_MS,
} from "@/lib/parent-email/tokens";
import { readBounceEvent, shouldMarkParentEmailBounced } from "@/lib/parent-email/bounce";
import { parseAgeBucket } from "@/lib/onboarding/age-bucket";
import { parentEmailReachView } from "@/lib/parent-email/reach-view";
import { findAuthUserIdByEmail } from "@/lib/onboarding/parent-master-lookup";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/supabase/keys";
import { normalizeEmailAddress } from "@/lib/validation/email";
import { createClient as createBareClient } from "@supabase/supabase-js";

const copy = copyMatrix.parentEmailReach;

export type ParentEmailReachSnapshot = {
  status: "unverified" | "verified" | "bounced" | "ask";
  resendAvailableAt: string | null;
  requirePassword: boolean;
  canResend: boolean;
};

type ReachRow = {
  id: string;
  parent_id: string | null;
  child_id: string | null;
  email: string;
  status: "unverified" | "verified" | "bounced";
  last_sent_at: string | null;
  attempt_count: number;
  locked_until: string | null;
};

async function signedInUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

async function parentPasswordMatches(email: string, password: string): Promise<boolean> {
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();
  if (!url || !key || !password) return false;
  const client = createBareClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (data.session) await client.auth.signOut().catch(() => undefined);
  return !error && Boolean(data.user);
}

function readyAt(nowMs: number): string {
  return new Date(nowMs + PARENT_EMAIL_RESEND_COOLDOWN_MS).toISOString();
}

async function childContext(admin: ReturnType<typeof createAdminClient>, childId: string) {
  const { data: profile } = await admin
    .from("profiles")
    .select("account_role, account_status, age_bucket")
    .eq("id", childId)
    .maybeSingle();
  if (profile?.account_role !== "child") return null;
  const { data: link } = await admin
    .from("parent_child")
    .select("parent_id")
    .eq("child_id", childId)
    .maybeSingle();
  const parentId = typeof link?.parent_id === "string" ? link.parent_id : null;
  let parentEmail: string | null = null;
  if (parentId) {
    const { data: parentUser } = await admin.auth.admin.getUserById(parentId);
    parentEmail = parentUser.user?.email?.trim().toLowerCase() || null;
  }
  const { data: childUser } = await admin.auth.admin.getUserById(childId);
  const childEmail = childUser.user?.email?.trim().toLowerCase() || null;
  const bucket = parseAgeBucket(profile.age_bucket);
  const { data: byParent } = parentId
    ? await admin.from("parent_email_reach").select("*").eq("parent_id", parentId).maybeSingle()
    : { data: null };
  const { data: byChild } = await admin
    .from("parent_email_reach")
    .select("*")
    .eq("child_id", childId)
    .maybeSingle();
  const row = (byParent ?? byChild) as ReachRow | null;
  return { bucket, parentId, parentEmail, childEmail, row, status: profile.account_status as string };
}

export async function loadParentEmailReach(
  placement: "academy" | "settings" | "approval",
): Promise<ParentEmailReachSnapshot | null> {
  try {
    const childId = await signedInUserId();
    if (!childId) return null;
    const admin = createAdminClient();
    const ctx = await childContext(admin, childId);
    if (!ctx || ctx.bucket === "adult_18_plus") return null;
    const ready = resendReadyAt(ctx.row?.last_sent_at, Date.now());
    return parentEmailReachView({
      placement,
      bucket: ctx.bucket,
      hasParent: Boolean(ctx.parentId),
      rowStatus: ctx.row?.status ?? null,
      resendAvailableAt: ready ? new Date(ready).toISOString() : null,
    });
  } catch {
    return null;
  }
}

async function sendVerify(email: string, token: string): Promise<{ ok: boolean; id?: string }> {
  const result = await sendOnboardingEmail({
    type: "PARENT_EMAIL_VERIFY",
    recipientEmail: email,
    data: { token },
    idempotencyKey: `parent-email-verify/${hashParentEmailToken(token).slice(0, 24)}`,
  });
  return { ok: result.success, id: result.success ? result.id : undefined };
}

async function recordSend(
  admin: ReturnType<typeof createAdminClient>,
  reachId: string,
  email: string,
  resendId?: string,
) {
  if (!resendId) return;
  await admin.from("parent_email_sends").insert({
    reach_id: reachId,
    email,
    resend_email_id: resendId,
  });
}

/** Signup verify mail for an under-13 parent address. Never throws. */
export async function issueSignupParentEmailVerification(
  childId: string,
  email: string,
): Promise<void> {
  try {
    const normalized = normalizeEmailAddress(email);
    if (!normalized) return;
    const admin = createAdminClient();
    const token = generateParentEmailToken();
    const now = new Date();
    const sent = await sendVerify(normalized, token);
    const patch = {
      parent_id: null,
      child_id: childId,
      email: normalized,
      status: "unverified" as const,
      token_hash: sent.ok ? hashParentEmailToken(token) : null,
      token_expires_at: sent.ok
        ? new Date(now.getTime() + PARENT_EMAIL_TOKEN_TTL_MS).toISOString()
        : null,
      last_sent_at: sent.ok ? now.toISOString() : null,
      updated_at: now.toISOString(),
    };
    const { data: existing } = await admin
      .from("parent_email_reach")
      .select("id, status")
      .eq("child_id", childId)
      .maybeSingle();
    if (existing?.status === "verified") return;
    const saved = existing
      ? await admin.from("parent_email_reach").update(patch).eq("id", existing.id).select("id").maybeSingle()
      : await admin.from("parent_email_reach").insert(patch).select("id").maybeSingle();
    if (saved.data?.id) await recordSend(admin, saved.data.id, normalized, sent.id);
  } catch {
    // The learner still gets in.
  }
}

export async function confirmParentEmailToken(
  token: string,
): Promise<"verified" | "expired" | "invalid"> {
  const trimmed = token.trim();
  if (!trimmed) return "invalid";
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("parent_email_reach")
      .select("id, token_expires_at, status")
      .eq("token_hash", hashParentEmailToken(trimmed))
      .maybeSingle();
    if (!data) return "invalid";
    if (data.token_expires_at && Date.parse(data.token_expires_at) <= Date.now()) return "expired";
    await admin
      .from("parent_email_reach")
      .update({
        status: "verified",
        verified_at: new Date().toISOString(),
        bounced_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    return "verified";
  } catch {
    return "invalid";
  }
}

export async function resendParentEmail(): Promise<
  { ok: true; resendAvailableAt: string } | { ok: false; error: string; resendAvailableAt?: string }
> {
  const childId = await signedInUserId();
  if (!childId) return { ok: false, error: copy.resendFailed };
  const admin = createAdminClient();
  const ctx = await childContext(admin, childId);
  const email = ctx?.row?.email ?? ctx?.parentEmail;
  if (!ctx || !email || !ctx.row) return { ok: false, error: copy.resendFailed };
  const now = Date.now();
  const ready = resendReadyAt(ctx.row.last_sent_at, now);
  if (ready) {
    return { ok: false, error: copy.resendWait.replace("{seconds}", String(Math.ceil((ready - now) / 1000))), resendAvailableAt: new Date(ready).toISOString() };
  }
  if (ctx.parentId) {
    const token = generateParentEmailToken();
    const sent = await sendVerify(email, token);
    if (!sent.ok) return { ok: false, error: copy.resendFailed };
    await admin.from("parent_email_reach").update({
      token_hash: hashParentEmailToken(token),
      token_expires_at: new Date(now + PARENT_EMAIL_TOKEN_TTL_MS).toISOString(),
      last_sent_at: new Date(now).toISOString(),
      status: ctx.row.status === "verified" ? "verified" : "unverified",
      bounced_at: null,
      updated_at: new Date(now).toISOString(),
    }).eq("id", ctx.row.id);
    await recordSend(admin, ctx.row.id, email, sent.id);
  } else {
    const sent = await sendTeenInvite(admin, childId, email, ctx.childEmail);
    if (!sent.ok) return { ok: false, error: copy.resendFailed };
    await admin.from("parent_email_reach").update({
      last_sent_at: new Date(now).toISOString(),
      status: "unverified",
      bounced_at: null,
      updated_at: new Date(now).toISOString(),
    }).eq("id", ctx.row.id);
    await recordSend(admin, ctx.row.id, email, sent.id);
  }
  return { ok: true, resendAvailableAt: readyAt(now) };
}

async function sendTeenInvite(
  admin: ReturnType<typeof createAdminClient>,
  childId: string,
  email: string,
  childAuthEmail: string | null,
): Promise<{ ok: boolean; id?: string }> {
  if (childAuthEmail && email === childAuthEmail) return { ok: false };
  const { data: child } = await admin.from("profiles").select("username").eq("id", childId).maybeSingle();
  const username = typeof child?.username === "string" ? child.username : "your child";
  await admin
    .from("consent_requests")
    .update({ status: "cancelled" })
    .eq("child_id", childId)
    .eq("kind", "parent_claim")
    .eq("status", "pending");
  const token = generateOpaqueConsentToken();
  const { error } = await admin.from("consent_requests").insert({
    kind: "parent_claim",
    status: "pending",
    child_id: childId,
    parent_email: email,
    token_hash: hashConsentToken(token),
    expires_at: consentRequestExpiresAt().toISOString(),
  });
  if (error) return { ok: false };
  const result = await sendOnboardingEmail({
    type: "LAUNCHPAD_PARENT_INVITE",
    recipientEmail: email,
    data: { username, token },
    idempotencyKey: `launchpad-parent-invite/${hashConsentToken(token).slice(0, 24)}`,
  });
  return { ok: result.success, id: result.success ? result.id : undefined };
}

export async function submitParentEmail(input: {
  email: string;
  parentPassword?: string;
  placement?: "academy" | "settings" | "approval";
}): Promise<{ ok: true; notice: string } | { ok: false; error: string }> {
  const childId = await signedInUserId();
  if (!childId) return { ok: false, error: copy.resendFailed };
  const email = normalizeEmailAddress(input.email);
  if (!email) return { ok: false, error: copy.formatError };
  const admin = createAdminClient();
  const ctx = await childContext(admin, childId);
  if (!ctx) return { ok: false, error: copy.resendFailed };
  const now = Date.now();
  const attempts = {
    failedTries: ctx.row?.attempt_count ?? 0,
    lockedUntil: ctx.row?.locked_until ?? null,
  };
  const approvalEmailOnly = input.placement === "approval";
  if (!approvalEmailOnly && passwordChangeLocked(attempts, now)) {
    return { ok: false, error: copy.lockedError };
  }

  if (ctx.parentId && ctx.parentEmail) {
    const verified = ctx.row?.status === "verified";
    if (approvalEmailOnly) {
      if (verified && email !== ctx.parentEmail) {
        return { ok: false, error: copy.verifiedLocked };
      }
      if (verified) {
        return { ok: true, notice: copy.sameVerified };
      }
      const ready = resendReadyAt(ctx.row?.last_sent_at, now);
      if (ready) {
        return { ok: false, error: copy.resendWait.replace("{seconds}", String(Math.ceil((ready - now) / 1000))) };
      }
      if (email !== ctx.parentEmail) {
        const taken = await findAuthUserIdByEmail(email);
        if (taken && taken !== ctx.parentId) return { ok: false, error: copy.takenError };
      }
      const token = generateParentEmailToken();
      const sent = await sendVerify(email, token);
      const patch = {
        parent_id: ctx.parentId,
        child_id: null,
        email,
        status: "unverified" as const,
        token_hash: hashParentEmailToken(token),
        token_expires_at: new Date(now + PARENT_EMAIL_TOKEN_TTL_MS).toISOString(),
        last_sent_at: sent.ok ? new Date(now).toISOString() : ctx.row?.last_sent_at ?? null,
        bounced_at: null,
        updated_at: new Date(now).toISOString(),
      };
      const saved = ctx.row
        ? await admin.from("parent_email_reach").update(patch).eq("id", ctx.row.id).select("id").maybeSingle()
        : await admin.from("parent_email_reach").insert(patch).select("id").maybeSingle();
      if (saved.data?.id) await recordSend(admin, saved.data.id, email, sent.id);
      return { ok: true, notice: sent.ok ? copy.saved : copy.savedSendFailed };
    }

    const matches = await parentPasswordMatches(ctx.parentEmail, input.parentPassword ?? "");
    if (!matches) {
      const next = nextFailedPasswordAttempt(attempts, now);
      if (ctx.row) {
        await admin.from("parent_email_reach").update({
          attempt_count: next.failedTries,
          locked_until: next.lockedUntil,
          updated_at: new Date(now).toISOString(),
        }).eq("id", ctx.row.id);
      }
      return { ok: false, error: next.justLocked ? copy.lockedError : copy.passwordError };
    }
    if (email !== ctx.parentEmail) {
      const taken = await findAuthUserIdByEmail(email);
      if (taken && taken !== ctx.parentId) return { ok: false, error: copy.takenError };
      const { error } = await admin.auth.admin.updateUserById(ctx.parentId, {
        email,
        email_confirm: true,
      });
      if (error) return { ok: false, error: copy.resendFailed };
    } else if (verified) {
      return { ok: true, notice: copy.sameVerified };
    }
    const token = generateParentEmailToken();
    const sent = await sendVerify(email, token);
    const patch = {
      parent_id: ctx.parentId,
      child_id: null,
      email,
      status: "unverified" as const,
      token_hash: hashParentEmailToken(token),
      token_expires_at: new Date(now + PARENT_EMAIL_TOKEN_TTL_MS).toISOString(),
      last_sent_at: sent.ok ? new Date(now).toISOString() : ctx.row?.last_sent_at ?? null,
      attempt_count: 0,
      locked_until: null,
      bounced_at: null,
      updated_at: new Date(now).toISOString(),
    };
    const saved = ctx.row
      ? await admin.from("parent_email_reach").update(patch).eq("id", ctx.row.id).select("id").maybeSingle()
      : await admin.from("parent_email_reach").insert(patch).select("id").maybeSingle();
    if (saved.data?.id) await recordSend(admin, saved.data.id, email, sent.id);
    return { ok: true, notice: sent.ok ? copy.saved : copy.savedSendFailed };
  }

  if (ctx.childEmail && email === ctx.childEmail) return { ok: false, error: copy.ownEmailError };
  const ready = resendReadyAt(ctx.row?.last_sent_at, now);
  if (ready) return { ok: false, error: copy.resendWait.replace("{seconds}", "60") };
  const next = nextFailedPasswordAttempt(attempts, now);
  const sent = await sendTeenInvite(admin, childId, email, ctx.childEmail);
  if (!sent.ok) return { ok: false, error: copy.resendFailed };
  const patch = {
    parent_id: null,
    child_id: childId,
    email,
    status: "unverified" as const,
    last_sent_at: new Date(now).toISOString(),
    attempt_count: next.failedTries,
    locked_until: next.lockedUntil,
    bounced_at: null,
    updated_at: new Date(now).toISOString(),
  };
  const saved = ctx.row
    ? await admin.from("parent_email_reach").update(patch).eq("id", ctx.row.id).select("id").maybeSingle()
    : await admin.from("parent_email_reach").insert(patch).select("id").maybeSingle();
  if (saved.data?.id) await recordSend(admin, saved.data.id, email, sent.id);
  return { ok: true, notice: copyMatrix.launchpadParentApproval.learner.inviteWaitingBody };
}

export async function applyParentEmailBounce(event: unknown): Promise<boolean> {
  const bounce = readBounceEvent(event);
  if (!bounce) return false;
  const admin = createAdminClient();
  const { data: send } = await admin
    .from("parent_email_sends")
    .select("reach_id, email")
    .eq("resend_email_id", bounce.emailId)
    .maybeSingle();
  if (!send?.reach_id) return false;
  const { data: row } = await admin
    .from("parent_email_reach")
    .select("id, email")
    .eq("id", send.reach_id)
    .maybeSingle();
  if (
    !shouldMarkParentEmailBounced({
      recipients: bounce.recipients,
      sentTo: typeof send.email === "string" ? send.email : null,
      currentEmail: typeof row?.email === "string" ? row.email : null,
    })
  ) {
    return false;
  }
  await admin
    .from("parent_email_reach")
    .update({
      status: "bounced",
      bounced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", send.reach_id);
  return true;
}
