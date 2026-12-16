"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CohortTrackField } from "@/components/onboarding/cohort-track-field";
import { Button } from "@/components/ui/button";
import { CredentialForm } from "@/components/ui/credential-form";
import { TermsConsentCheckbox } from "@/components/legal/terms-consent-checkbox";
import { collectAccountProgress } from "@/lib/dashboard/account-progress-local";
import {
  masteryCohortAgeRangeWords,
  masteryCohortLabel,
  parseMasteryCohort,
  type MasteryCohort,
} from "@/lib/dashboard/mastery-cohort";
import { handoffBetaSaveToChild } from "@/lib/onboarding/beta-save-handoff";
import {
  betaHouseholdFieldErrors,
  type BetaHouseholdField,
} from "@/lib/onboarding/beta-household-input";
import {
  clearStoredBetaParentEmail,
  readStoredBetaParentEmail,
} from "@/lib/onboarding/beta-parent-email";
import {
  DASHBOARD_ACADEMY_PATH,
  isGuestSession,
  ONBOARDING_SIGN_IN_PATH,
  readUserSession,
} from "@/lib/onboarding/guest-session";
import { saveBetaHousehold } from "@/lib/onboarding/save-beta-household";
import { useHydrated } from "@/lib/ui/use-hydrated";

const fieldClass =
  "w-full rounded-nga-lg border-2 border-[#E5E5E5] bg-[#F7F7F7] px-4 py-3 font-sans text-base text-nga-ink transition-colors placeholder:text-nga-slate/60 focus:border-nga-secondary focus:bg-white focus:outline-none";

type FormErrors = Partial<
  Record<
    BetaHouseholdField | "confirmParentPassword" | "confirmChildPassword" | "form",
    string
  >
>;

export function SaveBetaProgressForm() {
  const router = useRouter();
  const hydrated = useHydrated();
  const submitInFlightRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [alreadySaved, setAlreadySaved] = useState(false);
  const [email, setEmail] = useState("");
  const [parentPassword, setParentPassword] = useState("");
  const [confirmParentPassword, setConfirmParentPassword] = useState("");
  const [childUsername, setChildUsername] = useState("");
  const [childPassword, setChildPassword] = useState("");
  const [confirmChildPassword, setConfirmChildPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [guestCohort, setGuestCohort] = useState<MasteryCohort | null>(null);
  const [pickedCohort, setPickedCohort] = useState<MasteryCohort | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setEmail(readStoredBetaParentEmail() ?? "");
    const session = readUserSession();
    if (session?.accessMode === "registered") {
      setAlreadySaved(true);
    } else if (session && isGuestSession(session)) {
      setGuestCohort(
        parseMasteryCohort(session.curriculumCohort ?? session.ageTier),
      );
    }
    setReady(true);
  }, []);

  const cohort = guestCohort ?? pickedCohort;

  function clearField(key: keyof FormErrors) {
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitInFlightRef.current) return;

    const next: FormErrors = {
      ...betaHouseholdFieldErrors({
        parentEmail: email,
        parentPassword,
        termsAccepted,
        childUsername,
        childPassword,
        cohort,
      }),
    };
    if (!confirmParentPassword) {
      next.confirmParentPassword = "Confirm the parent password.";
    } else if (parentPassword && confirmParentPassword !== parentPassword) {
      next.confirmParentPassword = "Passwords don't match.";
    }
    if (!confirmChildPassword) {
      next.confirmChildPassword = "Confirm the learner password.";
    } else if (childPassword && confirmChildPassword !== childPassword) {
      next.confirmChildPassword = "Passwords don't match.";
    }

    if (Object.values(next).some(Boolean)) {
      setErrors(next);
      return;
    }

    submitInFlightRef.current = true;
    setIsSubmitting(true);
    setErrors({});

    try {
      const result = await saveBetaHousehold({
        parentEmail: email,
        parentPassword,
        termsAccepted: true,
        childUsername,
        childPassword,
        cohort: cohort ?? "",
        progress: collectAccountProgress(),
      });

      if (!result.success) {
        submitInFlightRef.current = false;
        setIsSubmitting(false);
        setErrors({ form: result.error });
        return;
      }

      if (result.account.accountRole !== "child") {
        submitInFlightRef.current = false;
        setIsSubmitting(false);
        setErrors({
          form: "The learner session did not open. Sign in with the learner username and password to keep playing.",
        });
        return;
      }

      clearStoredBetaParentEmail();
      try {
        await handoffBetaSaveToChild({
          account: result.account,
          childPassword,
        });
      } catch {
        // Academy sync applies the child cookie and keeps guest coins on that profile.
      }
      router.replace(DASHBOARD_ACADEMY_PATH);
      router.refresh();
    } catch {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
      setErrors({
        form: "We could not finish saving. Check the details and try again.",
      });
    }
  }

  if (!hydrated || !ready) {
    return (
      <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10" aria-busy="true">
        <h1 className="font-heading text-3xl font-extrabold text-nga-primary">
          Save your progress
        </h1>
      </section>
    );
  }

  if (alreadySaved) {
    return (
      <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 py-10">
        <h1 className="font-heading text-3xl font-extrabold text-nga-primary">
          Save your progress
        </h1>
        <p className="font-sans text-base leading-relaxed text-nga-slate">
          This login is already saved.
        </p>
        <Button variant="cta" fullWidth onClick={() => router.push(DASHBOARD_ACADEMY_PATH)}>
          Back to Academy
        </Button>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8 sm:py-12">
      <div className="space-y-2 text-center">
        <h1 className="font-heading text-3xl font-extrabold leading-tight text-nga-primary">
          Save your progress
        </h1>
        <p className="font-sans text-sm leading-relaxed text-nga-slate sm:text-base">
          Create the parent login and the learner login on this screen. Your
          child keeps playing on their own profile.
        </p>
      </div>

      <CredentialForm className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
        {errors.form ? (
          <p className="font-sans text-sm font-medium text-[#031F82]" role="alert">
            {errors.form}
          </p>
        ) : null}

        <label className="block space-y-2">
          <span className="font-heading text-sm font-bold text-nga-primary">Parent email</span>
          <input
            className={fieldClass}
            type="email"
            name="parentEmail"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearField("email");
            }}
            aria-invalid={errors.email ? true : undefined}
          />
          {errors.email ? <FieldError>{errors.email}</FieldError> : null}
        </label>

        <label className="block space-y-2">
          <span className="font-heading text-sm font-bold text-nga-primary">Parent password</span>
          <input
            className={fieldClass}
            type="password"
            name="parentPassword"
            autoComplete="new-password"
            value={parentPassword}
            onChange={(event) => {
              setParentPassword(event.target.value);
              clearField("parentPassword");
            }}
            aria-invalid={errors.parentPassword ? true : undefined}
          />
          {errors.parentPassword ? <FieldError>{errors.parentPassword}</FieldError> : null}
        </label>

        <label className="block space-y-2">
          <span className="font-heading text-sm font-bold text-nga-primary">
            Confirm parent password
          </span>
          <input
            className={fieldClass}
            type="password"
            name="confirmParentPassword"
            autoComplete="new-password"
            value={confirmParentPassword}
            onChange={(event) => {
              setConfirmParentPassword(event.target.value);
              clearField("confirmParentPassword");
            }}
            aria-invalid={errors.confirmParentPassword ? true : undefined}
          />
          {errors.confirmParentPassword ? (
            <FieldError>{errors.confirmParentPassword}</FieldError>
          ) : null}
        </label>

        <TermsConsentCheckbox
          id="beta-save-terms"
          includeBetaTerms
          checked={termsAccepted}
          onChange={(checked) => {
            setTermsAccepted(checked);
            clearField("terms");
          }}
          error={errors.terms}
          disabled={isSubmitting}
        />

        <label className="block space-y-2">
          <span className="font-heading text-sm font-bold text-nga-primary">Learner username</span>
          <input
            className={fieldClass}
            type="text"
            name="childUsername"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={childUsername}
            onChange={(event) => {
              setChildUsername(event.target.value);
              clearField("childUsername");
            }}
            aria-invalid={errors.childUsername ? true : undefined}
          />
          {errors.childUsername ? <FieldError>{errors.childUsername}</FieldError> : null}
        </label>

        <label className="block space-y-2">
          <span className="font-heading text-sm font-bold text-nga-primary">Learner password</span>
          <input
            className={fieldClass}
            type="password"
            name="childPassword"
            autoComplete="new-password"
            value={childPassword}
            onChange={(event) => {
              setChildPassword(event.target.value);
              clearField("childPassword");
            }}
            aria-invalid={errors.childPassword ? true : undefined}
          />
          {errors.childPassword ? <FieldError>{errors.childPassword}</FieldError> : null}
        </label>

        <label className="block space-y-2">
          <span className="font-heading text-sm font-bold text-nga-primary">
            Confirm learner password
          </span>
          <input
            className={fieldClass}
            type="password"
            name="confirmChildPassword"
            autoComplete="new-password"
            value={confirmChildPassword}
            onChange={(event) => {
              setConfirmChildPassword(event.target.value);
              clearField("confirmChildPassword");
            }}
            aria-invalid={errors.confirmChildPassword ? true : undefined}
          />
          {errors.confirmChildPassword ? (
            <FieldError>{errors.confirmChildPassword}</FieldError>
          ) : null}
        </label>

        {guestCohort ? (
          <div
            className="rounded-nga-lg bg-[#F7F7F7] px-4 py-3"
            data-beta-cohort={guestCohort}
          >
            <p className="font-heading text-sm font-bold text-nga-primary">Learner track</p>
            <p className="mt-1 font-sans text-base font-semibold text-nga-ink">
              {masteryCohortLabel(guestCohort)}
            </p>
            <p className="font-sans text-sm text-nga-slate">
              Ages {masteryCohortAgeRangeWords(guestCohort)}
            </p>
          </div>
        ) : (
          <div data-beta-cohort-picker="">
            <CohortTrackField
              value={pickedCohort}
              onChange={(next) => {
                setPickedCohort(next);
                clearField("cohort");
              }}
              legend="Learner track"
              hint="Pick the track that matches your child's age."
              error={errors.cohort}
            />
          </div>
        )}

        <Button type="submit" variant="cta" fullWidth disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Save progress"}
        </Button>
      </CredentialForm>

      <p className="mt-6 text-center font-sans text-sm text-nga-slate">
        Already have a login?{" "}
        <Link
          href={ONBOARDING_SIGN_IN_PATH}
          className="font-heading font-bold text-[#0CC1E0] underline-offset-2 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </section>
  );
}

function FieldError({ children }: { children: string }) {
  return (
    <p className="font-sans text-sm font-medium text-[#031F82]" role="alert">
      {children}
    </p>
  );
}
