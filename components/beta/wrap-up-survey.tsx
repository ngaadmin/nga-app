"use client";

import { useRef, useEffect, useState, type FormEvent, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { flushSync } from "react-dom";
import { copyMatrix } from "@/constants/copyMatrix";
import { AcademyTabIconA, LaunchpadTabIconA, VaultTabIconA } from "@/lib/dashboard/tab-icons-a";
import {
  readStoredInviteEmail,
  rememberInviteEmail,
  rememberInviteEmailFromHash,
} from "@/lib/feedback/invite-email";
import {
  SURVEY_AREA_OPTIONS,
  SURVEY_RETURN_OPTIONS,
  type SurveyArea,
  type SurveyReturn,
} from "@/lib/feedback/survey-rules";
import {
  markBetaSurveyStarted,
  markBetaSurveySubmitted,
} from "@/lib/beta/survey-nudge";
import { storeBetaParentEmail } from "@/lib/onboarding/beta-parent-email";
import { readUserSession } from "@/lib/onboarding/guest-session";
import { cn } from "@/lib/utils/cn";
import { isValidEmail } from "@/lib/validation/email";

const copy = copyMatrix.survey;

const chipClass =
  "inline-flex h-[38px] shrink-0 items-center whitespace-nowrap rounded-full border-0 bg-[#F1F5F9] px-3.5 font-sans text-sm font-medium text-[#1E3A5F] outline-none md:px-2.5 aria-checked:bg-[#031F82] aria-checked:font-semibold aria-checked:text-white focus-visible:ring-2 focus-visible:ring-[#0CC1E0] focus-visible:ring-offset-2";

const segmentClass =
  "flex min-w-0 items-center justify-center whitespace-nowrap rounded-[9px] border-0 bg-transparent font-sans text-[12.5px] font-medium text-[#1E3A5F] outline-none md:text-[13px] aria-checked:bg-white aria-checked:font-semibold aria-checked:text-[#031F82] aria-checked:shadow-[0_1px_2px_rgba(3,31,130,0.10),0_2px_6px_rgba(3,31,130,0.10)] focus-visible:ring-2 focus-visible:ring-[#0CC1E0]";

const followUpClass =
  "nga-survey-reveal mt-2.5 h-12 w-full rounded-[12px] border-0 bg-[#F1F5F9] px-3.5 font-sans text-[15px] text-[#1E3A5F] outline-none placeholder:text-[#7A8AA3] focus-visible:ring-2 focus-visible:ring-[#0CC1E0]";

const noteClass =
  "block h-[84px] w-full resize-none rounded-[14px] border-0 bg-[#F1F5F9] px-3.5 py-3 font-sans text-[15px] leading-[1.45] text-[#1E3A5F] outline-none placeholder:text-[#7A8AA3] focus-visible:ring-2 focus-visible:ring-[#0CC1E0] md:h-[88px]";

const AREAS = [
  ["academy", copy.areas.academy, AcademyTabIconA],
  ["launchpad", copy.areas.launchpad, LaunchpadTabIconA],
  ["vault", copy.areas.vault, VaultTabIconA],
] as const;

type AreaKey = (typeof AREAS)[number][0];

const QUOTE_OPTIONS = ["yes", "no"] as const;
type QuoteChoice = (typeof QUOTE_OPTIONS)[number];

function nextRadioIndex(current: number, count: number, key: string): number | null {
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

function RadioSet<T extends string>({
  labelledBy,
  label,
  options,
  value,
  onChange,
  groupClassName,
  optionClassName,
  optionLabel,
  groupRef,
  describedBy,
  invalid,
}: {
  labelledBy?: string;
  label?: string;
  options: readonly T[];
  value: T | null;
  onChange: (next: T) => void;
  groupClassName: string;
  optionClassName: string;
  optionLabel: (option: T) => string;
  groupRef?: Ref<HTMLDivElement>;
  describedBy?: string;
  invalid?: boolean;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = value == null ? 0 : Math.max(0, options.indexOf(value));

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = nextRadioIndex(index, options.length, event.key);
    if (next == null) return;
    event.preventDefault();
    const option = options[next];
    if (!option) return;
    onChange(option);
    refs.current[next]?.focus();
  }

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-label={label}
      aria-describedby={describedBy}
      aria-invalid={invalid ? true : undefined}
      className={groupClassName}
    >
      {options.map((option, index) => {
        const checked = value === option;
        return (
          <button
            key={option}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={index === selectedIndex ? 0 : -1}
            onClick={() => onChange(option)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={optionClassName}
          >
            {optionLabel(option)}
          </button>
        );
      })}
    </div>
  );
}

function QuestionBlock({
  number,
  labelId,
  label,
  children,
}: {
  number: number;
  labelId: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-7 border-t border-[rgba(3,31,130,0.08)] pt-7 md:mt-[30px] md:pt-[30px]">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-[-2px] grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#E8F6FC] font-heading text-sm font-bold text-[#031F82]"
        >
          {number}
        </span>
        <p
          id={labelId}
          className="pt-0.5 font-heading text-[17px] font-semibold leading-[1.35] text-[#031F82] md:text-[18px]"
        >
          {label}
        </p>
      </div>
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

function saveGuestParentEmail(email: string): string | null {
  const saved = rememberInviteEmail(email);
  if (saved) storeBetaParentEmail(saved);
  return saved;
}

function FollowUpInput({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <input
      type="text"
      maxLength={2000}
      aria-label={copy.followUp}
      placeholder={copy.followUp}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={cn(followUpClass, className)}
    />
  );
}

export function WrapUpSurvey() {
  const [returnLikelihood, setReturnLikelihood] = useState<SurveyReturn | null>(null);
  const [returnFollowUp, setReturnFollowUp] = useState("");
  const [areas, setAreas] = useState<Partial<Record<AreaKey, SurveyArea>>>({});
  const [areaNotes, setAreaNotes] = useState<Partial<Record<AreaKey, string>>>({});
  const [childReaction, setChildReaction] = useState("");
  const [otherShare, setOtherShare] = useState("");
  const [email, setEmail] = useState("");
  const [showEmail, setShowEmail] = useState(false);
  const [quoteConsent, setQuoteConsent] = useState<QuoteChoice | null>(null);
  const [quoteHint, setQuoteHint] = useState(false);
  const quoteGroupRef = useRef<HTMLDivElement>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    markBetaSurveyStarted();
    rememberInviteEmailFromHash(window.location.hash);
    const session = readUserSession();
    const signedIn = session?.accessMode === "registered";
    const saved = readStoredInviteEmail();
    setShowEmail(!signedIn && !saved);
  }, []);

  const unlikely =
    returnLikelihood === "somewhat_unlikely" || returnLikelihood === "very_unlikely";

  function remindQuoteChoice() {
    flushSync(() => setQuoteHint(true));
    quoteGroupRef.current?.querySelector<HTMLButtonElement>('[role="radio"]')?.focus();
  }

  function onSubmitKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (sending || quoteConsent !== null) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    remindQuoteChoice();
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    if (quoteConsent === null) {
      remindQuoteChoice();
      return;
    }
    setQuoteHint(false);
    if (!returnLikelihood || !areas.academy || !areas.launchpad || !areas.vault) {
      setError(copy.chooseAnswer);
      return;
    }
    const trimmedEmail = email.trim();
    if (showEmail && !isValidEmail(trimmedEmail)) {
      setError(copy.invalidEmail);
      return;
    }
    setError(null);
    setSending(true);
    const saved = showEmail ? saveGuestParentEmail(trimmedEmail) : readStoredInviteEmail();
    try {
      const response = await fetch("/api/beta-survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          returnLikelihood,
          returnFollowUp: unlikely ? returnFollowUp.trim() : "",
          academy: areas.academy,
          academyFollowUp: areas.academy === "needs_work" ? (areaNotes.academy ?? "").trim() : "",
          launchpad: areas.launchpad,
          launchpadFollowUp:
            areas.launchpad === "needs_work" ? (areaNotes.launchpad ?? "").trim() : "",
          vault: areas.vault,
          vaultFollowUp: areas.vault === "needs_work" ? (areaNotes.vault ?? "").trim() : "",
          childReaction: childReaction.trim(),
          otherShare: otherShare.trim(),
          quoteConsent: quoteConsent === "yes",
          email: saved ?? "",
          viewport: `${window.innerWidth}x${window.innerHeight}`,
        }),
      });
      if (!response.ok) {
        setSending(false);
        setError(copy.sendError);
        return;
      }
      markBetaSurveySubmitted();
      setSent(true);
    } catch {
      setSending(false);
      setError(copy.sendError);
    }
  };

  return (
    <main className="min-h-dvh bg-white md:bg-[#E8F6FC]">
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes nga-survey-reveal {
            from { opacity: 0; transform: translateY(-4px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .nga-survey-reveal { animation: nga-survey-reveal 160ms ease-out; }
        }
      `}</style>
      <header className="flex items-center justify-center border-b border-[#E8F6FC] bg-white px-6 py-4">
        <img src="/nga-logo-tm.svg" alt="NextGenAchievers logo" className="h-14 w-auto md:h-16" />
      </header>
      <div className="md:flex md:justify-center md:px-6 md:py-10">
        <div className="mx-auto w-full max-w-[640px] bg-white px-5 pb-8 pt-6 md:rounded-[24px] md:px-8 md:pb-9 md:pt-8 md:shadow-[0_1px_2px_rgba(3,31,130,0.04),0_16px_40px_-12px_rgba(3,31,130,0.16)]">
          {sent ? (
            <div
              className="flex flex-col items-center px-5 pb-[72px] pt-14 text-center"
              data-testid="survey-sent"
              role="status"
            >
              <div className="relative h-[140px] w-[150px]">
                <img
                  src="/assets/illustrations/characters/penny/penny-master-512.webp"
                  alt=""
                  aria-hidden="true"
                  className="h-[140px] w-[140px] object-contain"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-1.5 right-0 grid h-11 w-11 place-items-center rounded-full bg-[#0CC1E0] shadow-[0_0_0_4px_#fff]"
                >
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="#fff" strokeWidth="3">
                    <path d="M5 12.5 9.2 17 19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </div>
              <h1 className="mt-[18px] font-heading text-[26px] font-extrabold leading-tight text-[#031F82]">
                {copy.sent}
              </h1>
              <p className="mt-3 max-w-[420px] font-sans text-base leading-[1.55] text-[#1E3A5F]">
                {copy.sentDetail}
              </p>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col" noValidate>
              <div className="flex items-center justify-between gap-4">
                <h1 className="font-heading text-[28px] font-extrabold leading-[1.15] text-[#031F82] md:text-[32px]">
                  {copy.title}
                </h1>
                <img
                  src="/assets/illustrations/characters/penny/penny-master-512.webp"
                  alt=""
                  aria-hidden="true"
                  className="h-[72px] w-[72px] shrink-0 object-contain md:h-[88px] md:w-[88px]"
                />
              </div>
              <p className="mt-2.5 font-sans text-base leading-[1.55] text-[#1E3A5F]">{copy.intro}</p>

              {showEmail ? (
                <div className="mt-6 flex flex-col gap-2">
                  <label
                    htmlFor="survey-parent-email"
                    className="font-sans text-sm font-semibold text-[#1E3A5F]"
                  >
                    {copy.emailLabel}
                  </label>
                  <input
                    id="survey-parent-email"
                    type="email"
                    value={email}
                    onChange={(event) => {
                      const next = event.target.value;
                      setEmail(next);
                      if (isValidEmail(next)) saveGuestParentEmail(next);
                    }}
                    autoComplete="email"
                    required
                    aria-required="true"
                    aria-describedby="survey-email-helper"
                    className="h-[46px] w-full rounded-[12px] border-0 bg-[#F1F5F9] px-3.5 text-base font-normal text-[#1E3A5F] outline-none focus-visible:ring-2 focus-visible:ring-[#0CC1E0]"
                  />
                  <p
                    id="survey-email-helper"
                    className="font-sans text-sm font-normal leading-relaxed text-[#1E3A5F]"
                  >
                    {copy.emailHelper}
                  </p>
                </div>
              ) : null}

              <QuestionBlock number={1} labelId="q1-label" label={copy.returnQuestion}>
                <RadioSet
                  labelledBy="q1-label"
                  options={SURVEY_RETURN_OPTIONS}
                  value={returnLikelihood}
                  onChange={setReturnLikelihood}
                  groupClassName="flex flex-wrap gap-2 md:gap-1"
                  optionClassName={chipClass}
                  optionLabel={(option) => copy.returnOptions[option]}
                />
                {unlikely ? (
                  <FollowUpInput value={returnFollowUp} onChange={setReturnFollowUp} />
                ) : null}
              </QuestionBlock>

              <QuestionBlock number={2} labelId="q2-label" label={copy.areaQuestion}>
                <div className="flex flex-col gap-[18px] md:gap-3.5">
                  {AREAS.map(([key, label, Icon]) => (
                    <div
                      key={key}
                      className="flex flex-col gap-2 md:grid md:grid-cols-[204px_minmax(0,1fr)] md:items-center md:gap-x-4 md:gap-y-2.5"
                    >
                      <div className="flex items-center gap-2.5 whitespace-nowrap font-heading text-[15px] font-semibold text-[#1E3A5F]">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#E8F6FC] text-[#1E3A5F]">
                          <Icon className="h-5 w-5" />
                        </span>
                        {label}
                      </div>
                      <RadioSet
                        label={label}
                        options={SURVEY_AREA_OPTIONS}
                        value={areas[key] ?? null}
                        onChange={(option) => setAreas((current) => ({ ...current, [key]: option }))}
                        groupClassName="grid h-[38px] w-full grid-cols-4 gap-0.5 rounded-[12px] bg-[#F1F5F9] p-[3px] md:h-10"
                        optionClassName={segmentClass}
                        optionLabel={(option) => copy.areaOptions[option]}
                      />
                      {areas[key] === "needs_work" ? (
                        <FollowUpInput
                          value={areaNotes[key] ?? ""}
                          onChange={(next) => setAreaNotes((current) => ({ ...current, [key]: next }))}
                          className="md:col-start-2"
                        />
                      ) : null}
                    </div>
                  ))}
                </div>
              </QuestionBlock>

              <QuestionBlock number={3} labelId="q3-label" label={copy.childQuestion}>
                <textarea
                  rows={3}
                  maxLength={2000}
                  aria-labelledby="q3-label"
                  placeholder="Share a quick note (optional)"
                  value={childReaction}
                  onChange={(event) => setChildReaction(event.target.value)}
                  className={noteClass}
                />
              </QuestionBlock>

              <QuestionBlock number={4} labelId="q4-label" label={copy.otherQuestion}>
                <textarea
                  rows={3}
                  maxLength={2000}
                  aria-labelledby="q4-label"
                  placeholder="Share a quick note (optional)"
                  value={otherShare}
                  onChange={(event) => setOtherShare(event.target.value)}
                  className={noteClass}
                />
              </QuestionBlock>

              <div className="mt-8">
                <p
                  id="quote-label"
                  className="font-heading text-[17px] font-semibold leading-[1.35] text-[#031F82] md:text-[18px]"
                >
                  {copy.quoteQuestion}
                </p>
                <RadioSet
                  groupRef={quoteGroupRef}
                  labelledBy="quote-label"
                  describedBy={quoteHint ? "quote-hint" : undefined}
                  invalid={quoteHint}
                  options={QUOTE_OPTIONS}
                  value={quoteConsent}
                  onChange={(next) => {
                    setQuoteConsent(next);
                    setQuoteHint(false);
                  }}
                  groupClassName="mt-3.5 grid h-[38px] w-full grid-cols-2 gap-0.5 rounded-[12px] bg-[#F1F5F9] p-[3px] md:h-10 md:w-[200px]"
                  optionClassName={segmentClass}
                  optionLabel={(option) => copy.quoteOptions[option]}
                />
                {quoteHint ? (
                  <p
                    id="quote-hint"
                    role="alert"
                    className="mt-2 font-sans text-sm font-medium text-[#031F82]"
                  >
                    {copy.quoteHint}
                  </p>
                ) : null}
                {error ? (
                  <p role="alert" className="mt-2 font-sans text-sm font-medium text-[#031F82]">
                    {error}
                  </p>
                ) : null}
                <div className="mt-3 flex justify-start">
                  <button
                    type="submit"
                    disabled={sending}
                    aria-disabled={quoteConsent === null || undefined}
                    onKeyDown={onSubmitKeyDown}
                    className="inline-flex h-12 w-full items-center justify-center rounded-full border-0 bg-[#FFA503] px-9 font-heading text-base font-bold text-[#031F82] shadow-[0_6px_16px_-6px_rgba(200,130,2,0.55)] outline-none focus-visible:ring-2 focus-visible:ring-[#0CC1E0] focus-visible:ring-offset-2 disabled:opacity-40 md:w-auto md:min-w-[200px]"
                  >
                    {sending ? copy.sending : copy.send}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
