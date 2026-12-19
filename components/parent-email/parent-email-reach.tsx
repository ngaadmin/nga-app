"use client";

import { useEffect, useState } from "react";
import { CredentialForm } from "@/components/ui/credential-form";
import { copyMatrix } from "@/constants/copyMatrix";
import { suggestEmailTypo } from "@/lib/parent-email/suggest";
import {
  loadParentEmailReach,
  resendParentEmail,
  submitParentEmail,
  type ParentEmailReachSnapshot,
} from "@/lib/parent-email/actions";
import { useHydrated } from "@/lib/ui/use-hydrated";

type Placement = "academy" | "settings" | "approval";

/**
 * Re-enter the full parent email, or send the message again.
 * The stored address is never shown.
 */
export function ParentEmailReach({
  placement,
  onInvited,
  previewSnapshot,
}: {
  placement: Placement;
  /** First parent email from this stop. The stop switches to the sent line. */
  onInvited?: () => void;
  /** Test-only snapshot so the Level 4 card can render without a signed-in learner. */
  previewSnapshot?: ParentEmailReachSnapshot;
}) {
  const copy = copyMatrix.parentEmailReach;
  const hydrated = useHydrated();
  const [model, setModel] = useState<ParentEmailReachSnapshot | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [kept, setKept] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (previewSnapshot) {
      setModel(previewSnapshot);
      return;
    }
    let cancelled = false;
    void loadParentEmailReach(placement).then((next) => {
      if (!cancelled) setModel(next);
    });
    return () => {
      cancelled = true;
    };
  }, [placement, previewSnapshot]);

  useEffect(() => {
    if (!model?.resendAvailableAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [model?.resendAvailableAt]);

  if (!model) return null;
  const suggestion = suggestEmailTypo(email);
  const pendingTypo = Boolean(suggestion) && kept !== email.trim().toLowerCase();
  const waitMs = model.resendAvailableAt ? Date.parse(model.resendAvailableAt) - now : 0;
  const waiting = waitMs > 0;
  const lead =
    model.status === "bounced"
      ? { title: placement === "approval" ? "" : copy.bouncedTitle, body: copy.bouncedBody }
      : placement === "academy"
        ? { title: copy.academyTitle, body: copy.academyBody }
        : placement === "settings" && model.status === "verified"
          ? { title: copy.settingsTitle, body: copy.settingsVerifiedBody }
          : placement === "settings"
            ? { title: copy.settingsTitle, body: copy.settingsUnverifiedBody }
            : model.status === "ask"
              ? { title: "", body: "" }
              : model.status === "verified"
                ? { title: "", body: copy.approvalVerifiedHint }
                : { title: "", body: "" };

  async function resend() {
    setBusy(true);
    setError(null);
    const result = await resendParentEmail();
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      if (result.resendAvailableAt) {
        setModel((current) => current && { ...current, resendAvailableAt: result.resendAvailableAt ?? null });
      }
      return;
    }
    setNotice(copy.resendSent);
    setModel((current) =>
      current && { ...current, status: "unverified", resendAvailableAt: result.resendAvailableAt },
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingTypo || busy) return;
    setBusy(true);
    setError(null);
    const result = await submitParentEmail({
      email,
      parentPassword: model?.requirePassword ? password : undefined,
      placement,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const firstSend = model?.status === "ask";
    setNotice(firstSend ? null : result.notice);
    setEmail("");
    setPassword("");
    const next = await loadParentEmailReach(placement);
    setModel(next);
    if (firstSend) onInvited?.();
  }

  return (
    <section
      className="mx-4 mb-3 rounded-2xl bg-[#F7FBFF] px-4 py-3"
      data-parent-email-reach={placement}
      data-parent-email-status={model.status}
    >
      {lead.title && placement !== "approval" ? (
        <h2 className="font-heading text-sm font-extrabold text-[#031F82]">{lead.title}</h2>
      ) : null}
      {lead.body ? <p className="mt-1 font-sans text-sm text-[#1E3A5F]">{lead.body}</p> : null}
      {model.canResend ? (
        <button
          type="button"
          className="mt-3 h-11 rounded-full bg-[#031F82] px-5 font-heading text-sm font-bold text-white disabled:opacity-50"
          disabled={!hydrated || busy || waiting}
          onClick={() => void resend()}
        >
          {waiting
            ? copy.resendWait.replace("{seconds}", String(Math.max(1, Math.ceil(waitMs / 1000))))
            : busy
              ? copy.resendSending
              : copy.resend}
        </button>
      ) : null}
      {placement === "approval" && model.status === "verified" ? null : (
        <CredentialForm className="mt-3 space-y-2" onSubmit={submit} noValidate>
          <label className="block space-y-1">
            <span className="font-heading text-sm font-bold text-[#031F82]">{copy.emailLabel}</span>
            <input
              className="w-full rounded-xl border-2 border-[#BDE9FB] bg-white px-3 py-2 font-sans text-sm"
              type="email"
              name="parentEmail"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError(null);
              }}
            />
          </label>
          {pendingTypo && suggestion ? (
            <div role="status" data-email-typo-suggestion={suggestion}>
              <p className="font-sans text-sm text-[#031F82]">
                {copy.typoSuggest.replace("{suggestion}", suggestion)}
              </p>
              <button type="button" className="mr-3 font-heading text-sm font-bold text-[#0CC1E0]" onClick={() => setEmail(suggestion)}>
                {copy.typoUse}
              </button>
              <button type="button" className="font-heading text-sm font-bold text-[#1E3A5F]" onClick={() => setKept(email.trim().toLowerCase())}>
                {copy.typoKeep}
              </button>
            </div>
          ) : null}
          {model.requirePassword ? (
            <label className="block space-y-1">
              <span className="font-heading text-sm font-bold text-[#031F82]">{copy.passwordLabel}</span>
              <input
                className="w-full rounded-xl border-2 border-[#BDE9FB] bg-white px-3 py-2 font-sans text-sm"
                type="password"
                name="parentPassword"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <span className="font-sans text-xs text-[#1E3A5F]">{copy.passwordHint}</span>
            </label>
          ) : null}
          {error ? (
            <p className="font-sans text-sm font-semibold text-[#031F82]" role="alert">{error}</p>
          ) : null}
          {notice ? <p className="font-sans text-sm text-[#031F82]" role="status">{notice}</p> : null}
          <button
            type="submit"
            disabled={!hydrated || busy}
            className="h-11 rounded-full bg-[#FFA503] px-5 font-heading text-sm font-bold text-[#031F82] disabled:opacity-50"
          >
            {busy ? copy.submitting : model.status === "ask" ? copy.sendLink : copy.submit}
          </button>
        </CredentialForm>
      )}
    </section>
  );
}
