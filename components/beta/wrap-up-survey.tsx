"use client";

import { useEffect, useState, type FormEvent } from "react";
import { copyMatrix } from "@/constants/copyMatrix";
import { readStoredInviteEmail, rememberInviteEmailFromHash } from "@/lib/feedback/invite-email";
import {
  SURVEY_AREA_OPTIONS,
  SURVEY_RETURN_OPTIONS,
  type SurveyArea,
  type SurveyReturn,
} from "@/lib/feedback/survey-rules";
import { readUserSession } from "@/lib/onboarding/guest-session";
import { cn } from "@/lib/utils/cn";
import { isValidEmail } from "@/lib/validation/email";

const copy = copyMatrix.survey;

const pillClass = (selected: boolean) =>
  cn(
    "inline-flex min-h-11 items-center justify-center rounded-full border-0 px-4 text-center font-heading text-sm font-bold",
    selected ? "bg-[#031F82] text-white" : "bg-[#F1F5F9] text-[#031F82]",
  );

const fieldClass =
  "mt-2 w-full resize-none rounded-[14px] border-0 bg-[#F1F5F9] px-4 py-3 font-sans text-base text-[#1E3A5F] outline-none placeholder:text-[#1E3A5F]/45 focus:ring-2 focus:ring-[#0CC1E0]";

const AREAS = [
  ["academy", copy.areas.academy],
  ["launchpad", copy.areas.launchpad],
  ["vault", copy.areas.vault],
] as const;

type AreaKey = (typeof AREAS)[number][0];

export function WrapUpSurvey() {
  const [returnLikelihood, setReturnLikelihood] = useState<SurveyReturn | null>(null);
  const [returnFollowUp, setReturnFollowUp] = useState("");
  const [areas, setAreas] = useState<Partial<Record<AreaKey, SurveyArea>>>({});
  const [areaNotes, setAreaNotes] = useState<Partial<Record<AreaKey, string>>>({});
  const [childReaction, setChildReaction] = useState("");
  const [otherShare, setOtherShare] = useState("");
  const [email, setEmail] = useState("");
  const [showEmail, setShowEmail] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    rememberInviteEmailFromHash(window.location.hash);
    const session = readUserSession();
    const signedIn = session?.accessMode === "registered";
    const saved = readStoredInviteEmail();
    setShowEmail(!signedIn && !saved);
  }, []);

  const unlikely =
    returnLikelihood === "somewhat_unlikely" || returnLikelihood === "very_unlikely";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    if (!returnLikelihood || !areas.academy || !areas.launchpad || !areas.vault) {
      setError(copy.chooseAnswer);
      return;
    }
    const trimmedEmail = email.trim();
    if (showEmail && trimmedEmail && !isValidEmail(trimmedEmail)) {
      setError(copy.invalidEmail);
      return;
    }
    setError(null);
    setSending(true);
    const saved = readStoredInviteEmail();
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
          email: showEmail ? trimmedEmail : (saved ?? ""),
          viewport: `${window.innerWidth}x${window.innerHeight}`,
        }),
      });
      if (!response.ok) {
        setSending(false);
        setError(copy.sendError);
        return;
      }
      setSent(true);
    } catch {
      setSending(false);
      setError(copy.sendError);
    }
  };

  return (
    <main className="min-h-dvh bg-white md:flex md:items-center md:justify-center md:bg-[#E8F6FC] md:p-8">
      <div className="mx-auto w-full max-w-[640px] bg-white px-5 py-8 md:rounded-[24px] md:px-8 md:py-10 md:shadow-[0_8px_30px_rgba(3,31,130,0.12)]">
        {sent ? (
          <div className="flex flex-col items-center px-1 py-6 text-center" data-testid="survey-sent">
            <span
              className="grid size-12 place-items-center rounded-full bg-[#E8F6FC] text-[#031F82]"
              aria-hidden
            >
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M5 12.5 9.2 17 19 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <h1 className="mt-4 font-heading text-[26px] font-extrabold leading-tight text-[#031F82]">
              {copy.sent}
            </h1>
            <p className="mt-3 font-sans text-base leading-relaxed text-[#1E3A5F]">{copy.sentDetail}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-8" noValidate>
            <div>
              <h1 className="font-heading text-[28px] font-extrabold leading-tight text-[#031F82]">
                {copy.title}
              </h1>
              <p className="mt-3 font-sans text-base leading-relaxed text-[#1E3A5F]">{copy.intro}</p>
            </div>

            {showEmail ? (
              <label className="flex flex-col gap-2 font-sans text-sm font-semibold text-[#1E3A5F]">
                {copy.emailLabel}
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  className={fieldClass}
                />
              </label>
            ) : null}

            <fieldset className="flex flex-col gap-3">
              <legend className="font-heading text-lg font-bold text-[#031F82]">
                {copy.returnQuestion}
              </legend>
              <div className="flex flex-col gap-2">
                {SURVEY_RETURN_OPTIONS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={returnLikelihood === value}
                    onClick={() => setReturnLikelihood(value)}
                    className={pillClass(returnLikelihood === value)}
                  >
                    {copy.returnOptions[value]}
                  </button>
                ))}
              </div>
              {unlikely ? (
                <label className="flex flex-col font-sans text-sm font-semibold text-[#1E3A5F]">
                  {copy.followUp}
                  <textarea
                    value={returnFollowUp}
                    onChange={(event) => setReturnFollowUp(event.target.value)}
                    rows={3}
                    maxLength={2000}
                    placeholder={copy.followUp}
                    className={fieldClass}
                  />
                </label>
              ) : null}
            </fieldset>

            <fieldset className="flex flex-col gap-5">
              <legend className="font-heading text-lg font-bold text-[#031F82]">
                {copy.areaQuestion}
              </legend>
              {AREAS.map(([key, label]) => (
                <div key={key} className="flex flex-col gap-2">
                  <p className="font-heading text-base font-bold text-[#1E3A5F]">{label}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {SURVEY_AREA_OPTIONS.map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={areas[key] === value}
                        onClick={() => setAreas((current) => ({ ...current, [key]: value }))}
                        className={pillClass(areas[key] === value)}
                      >
                        {copy.areaOptions[value]}
                      </button>
                    ))}
                  </div>
                  {areas[key] === "needs_work" ? (
                    <label className="flex flex-col font-sans text-sm font-semibold text-[#1E3A5F]">
                      {copy.followUp}
                      <textarea
                        value={areaNotes[key] ?? ""}
                        onChange={(event) =>
                          setAreaNotes((current) => ({ ...current, [key]: event.target.value }))
                        }
                        rows={3}
                        maxLength={2000}
                        placeholder={copy.followUp}
                        className={fieldClass}
                      />
                    </label>
                  ) : null}
                </div>
              ))}
            </fieldset>

            <label className="flex flex-col gap-2 font-heading text-lg font-bold text-[#031F82]">
              {copy.childQuestion}
              <textarea
                value={childReaction}
                onChange={(event) => setChildReaction(event.target.value)}
                rows={4}
                maxLength={2000}
                className={cn(fieldClass, "font-sans font-normal")}
              />
            </label>

            <label className="flex flex-col gap-2 font-heading text-lg font-bold text-[#031F82]">
              {copy.otherQuestion}
              <textarea
                value={otherShare}
                onChange={(event) => setOtherShare(event.target.value)}
                rows={4}
                maxLength={2000}
                className={cn(fieldClass, "font-sans font-normal")}
              />
            </label>

            {error ? (
              <p role="alert" className="font-sans text-sm font-medium text-[#031F82]">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={sending}
              className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full border-0 bg-[#FFA503] px-4 font-heading text-base font-bold text-[#031F82] disabled:opacity-40"
            >
              {sending ? copy.sending : copy.send}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
