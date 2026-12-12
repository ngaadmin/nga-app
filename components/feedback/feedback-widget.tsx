"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ClientPortal } from "@/components/ui/client-portal";
import { copyMatrix } from "@/constants/copyMatrix";
import {
  FEEDBACK_API_PATH,
  FEEDBACK_EMAIL_MAX,
  FEEDBACK_MESSAGE_MAX,
  resolveFeedbackVisibility,
  type FeedbackVisibility,
} from "@/lib/feedback/feedback-rules";
import { readUserSession } from "@/lib/onboarding/guest-session";
import { USER_SESSION_UPDATED_EVENT } from "@/lib/onboarding/user-session-events";
import { LAYER_CLASS, LAYER_ROOT_IDS } from "@/lib/ui/layers";
import { useDialogFocusTrap } from "@/lib/ui/use-dialog-focus-trap";
import { cn } from "@/lib/utils/cn";
import { isValidEmail } from "@/lib/validation/email";

const copy = copyMatrix.feedback;

const fieldClass =
  "w-full rounded-nga-lg border-2 border-[#E5E5E5] bg-[#F7F7F7] px-4 py-3 font-sans text-base text-nga-ink transition-colors placeholder:text-nga-slate/60 focus:border-nga-secondary focus:bg-white focus:outline-none";

type SubmitState = "idle" | "sending" | "sent";

/**
 * Lessons pin Next, Cash in, and the answer row to the bottom, so the
 * button sits under the mute control instead of on those targets.
 */
const LESSON_BUTTON_OFFSET =
  "top-[calc(env(safe-area-inset-top,0px)+4.25rem)]";

/**
 * Clears the phone bottom nav (~4.5rem) and the Launchpad tab bar (~5rem)
 * without sitting on those controls.
 */
const CHROME_BUTTON_OFFSET =
  "bottom-[calc(env(safe-area-inset-bottom,0px)+5.5rem)]";

/**
 * Always-on Feedback button. Not behind the Parent PIN, usable many times,
 * and never a separate page. The page it was opened from is captured
 * automatically. Signed-in accounts are not asked for an email.
 */
export function FeedbackWidget() {
  const pathname = usePathname() ?? "";
  const [visibility, setVisibility] = useState<FeedbackVisibility>({
    show: false,
    collectEmail: false,
  });

  useEffect(() => {
    const sync = () =>
      setVisibility(resolveFeedbackVisibility(readUserSession(), pathname));
    sync();
    window.addEventListener(USER_SESSION_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(USER_SESSION_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [pathname]);

  if (!visibility.show) return null;
  return (
    <FeedbackControl
      pathname={pathname}
      collectEmail={visibility.collectEmail}
    />
  );
}

function FeedbackControl({
  pathname,
  collectEmail,
}: {
  pathname: string;
  collectEmail: boolean;
}) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const panelRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const sentCloseRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [openedFrom, setOpenedFrom] = useState(pathname);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<SubmitState>("idle");
  const [error, setError] = useState<string | null>(null);
  const aboveLessonFooter = pathname.startsWith("/dashboard/academy/lesson");

  const close = useCallback(() => {
    setOpen(false);
    setState("idle");
    setError(null);
  }, []);

  useDialogFocusTrap(panelRef, open, close, messageRef);

  useEffect(() => {
    if (!open || state !== "sent") return;
    sentCloseRef.current?.focus();
  }, [open, state]);

  const openDialog = () => {
    // The page is fixed at the moment of opening.
    setOpenedFrom(pathname);
    setEmail("");
    setMessage("");
    setState("idle");
    setError(null);
    setOpen(true);
  };

  const sendAnother = () => {
    setMessage("");
    setError(null);
    setState("idle");
    window.requestAnimationFrame(() => messageRef.current?.focus());
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (state === "sending") return;
    const trimmedEmail = collectEmail ? email.trim() : "";
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setError(copy.invalidEmail);
      return;
    }
    setError(null);
    setState("sending");
    try {
      const response = await fetch(FEEDBACK_API_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pagePath: openedFrom,
          email: trimmedEmail,
          message: message.trim(),
        }),
      });
      if (!response.ok) {
        setState("idle");
        setError(copy.sendError);
        return;
      }
      setState("sent");
    } catch {
      setState("idle");
      setError(copy.sendError);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        data-testid="feedback-button"
        className={cn(
          "fixed right-3 inline-flex min-h-11 items-center justify-center rounded-full border-2 border-[#031F82] bg-white px-4 font-heading text-sm font-bold text-[#031F82] shadow-nga-pop hover:bg-[#FFF8EC] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#031F82] print:hidden",
          aboveLessonFooter ? LESSON_BUTTON_OFFSET : CHROME_BUTTON_OFFSET,
          LAYER_CLASS.chrome,
        )}
      >
        {copy.button}
      </button>
      {open ? (
        <ClientPortal rootId={LAYER_ROOT_IDS.modal}>
          <div
            className={cn(
              "pointer-events-auto fixed inset-0 flex items-end justify-center bg-[#031F82]/50 p-4 print:hidden sm:items-center",
              LAYER_CLASS.modal,
            )}
            onClick={close}
          >
            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              tabIndex={-1}
              data-testid="feedback-dialog"
              className="w-full max-w-sm rounded-[24px] bg-white p-6 shadow-nga-pop outline-none"
              onClick={(event) => event.stopPropagation()}
            >
              <h2
                id={titleId}
                className="font-heading text-[22px] font-extrabold leading-tight text-[#031F82]"
              >
                {copy.title}
              </h2>
              {state === "sent" ? (
                <>
                  <p
                    role="status"
                    data-testid="feedback-sent"
                    className="mt-4 font-sans text-base font-semibold leading-relaxed text-[#1E3A5F]"
                  >
                    {copy.sent}
                  </p>
                  <div className="mt-6 flex flex-col gap-3">
                    <button
                      ref={sentCloseRef}
                      type="button"
                      onClick={close}
                      className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[16px] border-b-4 border-[#C88202] bg-[#FFA503] px-4 font-heading text-base font-bold text-[#031F82] hover:brightness-[1.02]"
                    >
                      {copy.close}
                    </button>
                    <button
                      type="button"
                      onClick={sendAnother}
                      className="inline-flex min-h-12 w-full items-center justify-center rounded-[16px] font-heading text-base font-semibold text-[#031F82] hover:bg-[#031F82]/5"
                    >
                      {copy.another}
                    </button>
                  </div>
                </>
              ) : (
                <form onSubmit={submit} className="mt-3 flex flex-col gap-3" noValidate>
                  <p className="font-sans text-sm text-[#1E3A5F]">
                    <span className="font-semibold">{copy.pageLabel}: </span>
                    <span data-testid="feedback-page" className="break-all">
                      {openedFrom}
                    </span>
                  </p>
                  <label className="flex flex-col gap-1 font-sans text-sm font-medium text-[#1E3A5F]">
                    {copy.messageLabel}
                    <textarea
                      ref={messageRef}
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      maxLength={FEEDBACK_MESSAGE_MAX}
                      rows={4}
                      className={fieldClass}
                    />
                  </label>
                  {collectEmail ? (
                    <label className="flex flex-col gap-1 font-sans text-sm font-medium text-[#1E3A5F]">
                      {copy.emailLabel}
                      <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        maxLength={FEEDBACK_EMAIL_MAX}
                        autoComplete="email"
                        className={fieldClass}
                      />
                    </label>
                  ) : null}
                  {error ? (
                    <p role="alert" className="font-sans text-sm font-medium text-[#031F82]">
                      {error}
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-col gap-3">
                    <button
                      type="submit"
                      disabled={state === "sending"}
                      aria-busy={state === "sending" || undefined}
                      className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[16px] border-b-4 border-[#C88202] bg-[#FFA503] px-4 font-heading text-base font-bold text-[#031F82] hover:brightness-[1.02] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {state === "sending" ? copy.sending : copy.send}
                    </button>
                    <button
                      type="button"
                      onClick={close}
                      disabled={state === "sending"}
                      className="inline-flex min-h-12 w-full items-center justify-center rounded-[16px] font-heading text-base font-semibold text-[#031F82] hover:bg-[#031F82]/5 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {copy.cancel}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </ClientPortal>
      ) : null}
    </>
  );
}
