"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import { ClientPortal } from "@/components/ui/client-portal";
import { copyMatrix } from "@/constants/copyMatrix";
import {
  FEEDBACK_API_PATH,
  FEEDBACK_CATEGORIES,
  FEEDBACK_MESSAGE_MAX,
  feedbackPathname,
  isFeedbackHiddenPath,
  type FeedbackCategory,
} from "@/lib/feedback/feedback-rules";
import { readStoredInviteEmail, rememberInviteEmail } from "@/lib/feedback/invite-email";
import { storeBetaParentEmail } from "@/lib/onboarding/beta-parent-email";
import { readUserSession } from "@/lib/onboarding/guest-session";
import { LAYER_CLASS, LAYER_ROOT_IDS } from "@/lib/ui/layers";
import { useDialogFocusTrap } from "@/lib/ui/use-dialog-focus-trap";
import { cn } from "@/lib/utils/cn";
import { isValidEmail } from "@/lib/validation/email";

const copy = copyMatrix.feedback;

const CATEGORY_LABEL: Record<FeedbackCategory, string> = {
  love_it: copy.loveIt,
  idea: copy.idea,
  issue: copy.issue,
};

const fieldClass =
  "w-full resize-none rounded-[14px] border-0 bg-[#F1F5F9] px-4 py-3 font-sans text-base text-[#1E3A5F] outline-none placeholder:text-[#1E3A5F]/45 focus:ring-2 focus:ring-[#0CC1E0]";

const primaryClass =
  "inline-flex min-h-[52px] w-full items-center justify-center rounded-full border-0 bg-[#FFA503] px-4 font-heading text-base font-bold text-[#031F82] hover:brightness-[1.02] disabled:cursor-not-allowed disabled:opacity-40";

const textActionClass =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full border-0 bg-transparent px-4 font-heading text-base font-semibold text-[#031F82] hover:bg-[#031F82]/5 disabled:cursor-not-allowed disabled:opacity-40";

type SubmitState = "idle" | "sending" | "sent";

/**
 * Phone and tablet lesson: under the mute control, clear of the speaker icon.
 * Wide lesson (1024px+): bottom-right corner, clear of mute, Next, and Cash in.
 * Other screens: above the bottom nav on a phone, 24px from the corner on desktop.
 */
const LESSON_BUTTON_POSITION =
  "right-3 top-[calc(env(safe-area-inset-top,0px)+68px)] lg:top-auto lg:bottom-6 lg:right-6";

const STANDARD_BUTTON_POSITION =
  "right-3 bottom-[calc(env(safe-area-inset-bottom,0px)+88px)] md:bottom-6 md:right-6";

function browserAddress(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function guestNeedsParentEmail(): boolean {
  if (readUserSession()?.accessMode === "registered") return false;
  return !readStoredInviteEmail();
}

function saveGuestParentEmail(email: string): string | null {
  const saved = rememberInviteEmail(email);
  if (saved) storeBetaParentEmail(saved);
  return saved;
}

export function FeedbackWidget() {
  const pathname = usePathname() ?? "";
  const [browserPath, setBrowserPath] = useState<string | null>(null);

  useLayoutEffect(() => {
    const read = () => setBrowserPath(browserAddress());
    read();
    window.addEventListener("popstate", read);
    window.addEventListener("hashchange", read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener("hashchange", read);
    };
  }, [pathname]);

  const route = feedbackPathname(pathname);
  const fromBrowser = browserPath == null ? null : feedbackPathname(browserPath);
  const hidden =
    isFeedbackHiddenPath(pathname) ||
    (fromBrowser != null && isFeedbackHiddenPath(fromBrowser));
  if (hidden) return null;
  return <FeedbackControl pathname={route || fromBrowser || ""} />;
}

function FeedbackControl({ pathname }: { pathname: string }) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const panelRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [openedFrom, setOpenedFrom] = useState(pathname);
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<FeedbackCategory | null>(null);
  const [parentEmail, setParentEmail] = useState("");
  const [askEmail, setAskEmail] = useState(false);
  const [state, setState] = useState<SubmitState>("idle");
  const [error, setError] = useState<string | null>(null);
  const onLesson = pathname.startsWith("/dashboard/academy/lesson");
  const emailReady = !askEmail || isValidEmail(parentEmail);

  const close = useCallback(() => {
    setOpen(false);
    setState("idle");
    setError(null);
  }, []);

  useDialogFocusTrap(panelRef, open, close, state === "sent" ? closeRef : messageRef);

  useEffect(() => {
    if (!open || state !== "sent") return;
    closeRef.current?.focus();
  }, [open, state]);

  const openDialog = () => {
    setOpenedFrom(pathname);
    setMessage("");
    setCategory(null);
    setParentEmail("");
    setAskEmail(guestNeedsParentEmail());
    setState("idle");
    setError(null);
    setOpen(true);
  };

  const sendAnother = () => {
    setMessage("");
    setCategory(null);
    setParentEmail("");
    setAskEmail(guestNeedsParentEmail());
    setError(null);
    setState("idle");
    window.requestAnimationFrame(() => messageRef.current?.focus());
  };

  const onParentEmailChange = (value: string) => {
    setParentEmail(value);
    if (isValidEmail(value)) saveGuestParentEmail(value);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (state === "sending") return;
    if (askEmail && !isValidEmail(parentEmail)) {
      setError(copy.invalidEmail);
      return;
    }
    setError(null);
    setState("sending");
    const viewport = `${window.innerWidth}x${window.innerHeight}`;
    const email = askEmail
      ? (saveGuestParentEmail(parentEmail) ?? "")
      : (readStoredInviteEmail() ?? "");
    try {
      const response = await fetch(FEEDBACK_API_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pagePath: openedFrom,
          message: message.trim(),
          category,
          viewport,
          email,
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
          "fixed inline-flex h-11 items-center gap-2 rounded-full border-0 bg-[#FCA311] px-4 font-heading text-sm font-bold text-[#001C55] shadow-[0_4px_14px_rgba(0,28,85,0.18)] hover:brightness-[1.03] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#001C55] print:hidden",
          onLesson ? LESSON_BUTTON_POSITION : STANDARD_BUTTON_POSITION,
          LAYER_CLASS.chrome,
        )}
      >
        <SpeechBubbleIcon />
        {copy.button}
      </button>
      {open ? (
        <ClientPortal rootId={LAYER_ROOT_IDS.modal}>
          <div
            className={cn(
              "pointer-events-auto fixed inset-0 flex items-end justify-center bg-[#031F82]/50 print:hidden md:items-center md:p-6",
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
              className="max-h-[min(100dvh,760px)] w-full overflow-y-auto rounded-t-[24px] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_8px_30px_rgba(3,31,130,0.12)] outline-none md:max-w-[384px] md:rounded-[24px] md:px-6 md:pb-6 md:pt-5"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E3EDF5] md:hidden" aria-hidden />
              {state === "sent" ? (
                <SentState titleId={titleId} closeRef={closeRef} onClose={close} onAnother={sendAnother} />
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <h2
                      id={titleId}
                      className="font-heading text-[22px] font-extrabold leading-tight text-[#031F82]"
                    >
                      {copy.title}
                    </h2>
                    <button
                      type="button"
                      onClick={close}
                      aria-label={copy.close}
                      className="grid size-11 shrink-0 place-items-center rounded-full border-0 bg-transparent text-[28px] leading-none text-[#1E3A5F] hover:bg-[#F1F5F9]"
                    >
                      ×
                    </button>
                  </div>
                  <p className="mt-2 font-sans text-sm leading-relaxed text-[#1E3A5F]">
                    {copy.intro}
                  </p>
                  <form onSubmit={submit} className="mt-4 flex flex-col gap-4" noValidate>
                    <div className="flex flex-wrap gap-2" role="group" aria-label={copy.categoryLabel}>
                      {FEEDBACK_CATEGORIES.map((value) => {
                        const selected = category === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={selected}
                            data-testid={`feedback-category-${value}`}
                            onClick={() => setCategory(selected ? null : value)}
                            className={cn(
                              "inline-flex min-h-11 items-center rounded-full border-0 px-4 font-heading text-sm font-bold",
                              selected
                                ? "bg-[#031F82] text-white"
                                : "bg-[#F1F5F9] text-[#031F82]",
                            )}
                          >
                            {CATEGORY_LABEL[value]}
                          </button>
                        );
                      })}
                    </div>
                    <textarea
                      ref={messageRef}
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      maxLength={FEEDBACK_MESSAGE_MAX}
                      rows={4}
                      aria-label={copy.placeholder}
                      placeholder={copy.placeholder}
                      className={fieldClass}
                    />
                    {askEmail ? (
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor={`${baseId}-parent-email`}
                          className="font-sans text-sm font-semibold text-[#1E3A5F]"
                        >
                          {copy.emailLabel}
                        </label>
                        <input
                          id={`${baseId}-parent-email`}
                          type="email"
                          value={parentEmail}
                          onChange={(event) => onParentEmailChange(event.target.value)}
                          autoComplete="email"
                          required
                          aria-required="true"
                          aria-describedby={`${baseId}-email-helper`}
                          className="h-12 w-full rounded-[14px] border-0 bg-[#F1F5F9] px-4 text-base font-normal text-[#1E3A5F] outline-none placeholder:text-[#1E3A5F]/45 focus:ring-2 focus:ring-[#0CC1E0]"
                        />
                        <p
                          id={`${baseId}-email-helper`}
                          className="font-sans text-sm font-normal leading-relaxed text-[#1E3A5F]"
                        >
                          {copy.emailHelper}
                        </p>
                      </div>
                    ) : null}
                    {error ? (
                      <p role="alert" className="font-sans text-sm font-medium text-[#031F82]">
                        {error}
                      </p>
                    ) : null}
                    <button
                      type="submit"
                      disabled={state === "sending" || !emailReady}
                      aria-busy={state === "sending" || undefined}
                      className={primaryClass}
                    >
                      {state === "sending" ? copy.sending : copy.send}
                    </button>
                    <button
                      type="button"
                      onClick={close}
                      disabled={state === "sending"}
                      className={textActionClass}
                    >
                      {copy.cancel}
                    </button>
                  </form>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E3EDF5] pt-4">
                    <p className="font-sans text-sm text-[#1E3A5F]">{copy.finished}</p>
                    <Link
                      href="/beta/survey"
                      onClick={close}
                      className="font-heading text-sm font-bold text-[#031F82] underline decoration-[#0CC1E0] underline-offset-4"
                    >
                      {copy.surveyLink}
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </ClientPortal>
      ) : null}
    </>
  );
}

function SentState({
  titleId,
  closeRef,
  onClose,
  onAnother,
}: {
  titleId: string;
  closeRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onAnother: () => void;
}) {
  return (
    <div className="flex flex-col items-center px-1 pb-2 pt-2 text-center">
      <CheckCircle />
      <h2
        id={titleId}
        data-testid="feedback-sent"
        className="mt-4 font-heading text-[22px] font-extrabold leading-tight text-[#031F82]"
      >
        {copy.sent}
      </h2>
      <p className="mt-2 font-sans text-sm leading-relaxed text-[#1E3A5F]">{copy.sentDetail}</p>
      <div className="mt-6 flex w-full flex-col gap-2">
        <button ref={closeRef} type="button" onClick={onClose} className={primaryClass}>
          {copy.keepTesting}
        </button>
        <button type="button" onClick={onAnother} className={textActionClass}>
          {copy.another}
        </button>
      </div>
    </div>
  );
}

function SpeechBubbleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden>
      <path
        fill="currentColor"
        d="M5 3.5h14a2.5 2.5 0 0 1 2.5 2.5v8A2.5 2.5 0 0 1 19 16.5H9.2L5.5 19.8v-3.3H5A2.5 2.5 0 0 1 2.5 14V6A2.5 2.5 0 0 1 5 3.5Z"
      />
    </svg>
  );
}

function CheckCircle() {
  return (
    <span
      className="grid size-12 place-items-center rounded-full bg-[#E8F6FC] text-[#031F82]"
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.4">
        <path d="M5 12.5 9.2 17 19 7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
