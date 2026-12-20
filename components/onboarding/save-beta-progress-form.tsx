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
import {
  ADULT_PASSWORD_TOO_SHORT_ERROR,
  LEARNER_PASSWORD_TOO_SHORT_ERROR,
} from "@/lib/auth/password-policy";
import { handoffBetaSaveToChild } from "@/lib/onboarding/beta-save-handoff";
import {
  BETA_PARENT_BIRTH_YEAR_PROMPT,
  BETA_PARENT_BIRTH_YEAR_REQUIRED_ERROR,
  betaLearnerInviteFieldErrors,
  betaLearnerProfileFieldErrors,
  betaParentAdultFieldErrors,
  type BetaHouseholdField,
} from "@/lib/onboarding/beta-household-input";
import {
  BIRTH_YEAR_HELPER,
  BIRTH_YEAR_PROMPT,
} from "@/lib/onboarding/signup-age-check";
import { readStoredInviteEmail } from "@/lib/feedback/invite-email";
import {
  clearStoredBetaParentEmail,
  readStoredBetaParentEmail,
} from "@/lib/onboarding/beta-parent-email";
import { markExplorerPendingPlayAllowed } from "@/lib/onboarding/explorer-pending-consent";
import {
  DASHBOARD_ACADEMY_PATH,
  isGuestSession,
  ONBOARDING_SIGN_IN_PATH,
  ONBOARDING_SIGN_UP_PENDING_PATH,
  readUserSession,
} from "@/lib/onboarding/guest-session";
import { saveBetaHousehold } from "@/lib/onboarding/save-beta-household";
import { saveBetaLearnerInvite } from "@/lib/onboarding/save-beta-learner-invite";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { cn } from "@/lib/utils/cn";

const fieldClass =
  "w-full rounded-nga-lg border-2 bg-[#F7F7F7] px-4 py-3 font-sans text-base text-nga-ink transition-colors placeholder:text-nga-slate/60 focus:bg-white focus:outline-none";

function pillClass(invalid?: boolean) {
  return cn(
    fieldClass,
    invalid
      ? "border-[#E11D48] focus:border-[#E11D48]"
      : "border-[#E5E5E5] focus:border-nga-secondary",
  );
}

type SaveRole = "parent" | "learner";
type ParentStep = "adult" | "learner";
type LearnerStep = "profile" | "parent-email";

type FormErrors = Partial<
  Record<
    | BetaHouseholdField
    | "confirmParentPassword"
    | "confirmChildPassword"
    | "form"
    | "role",
    string
  >
>;

export function SaveBetaProgressForm() {
  const router = useRouter();
  const hydrated = useHydrated();
  const submitInFlightRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [alreadySaved, setAlreadySaved] = useState(false);
  const [role, setRole] = useState<SaveRole | null>(null);
  const [parentStep, setParentStep] = useState<ParentStep>("adult");
  const [learnerStep, setLearnerStep] = useState<LearnerStep>("profile");
  const [email, setEmail] = useState("");
  const [parentPassword, setParentPassword] = useState("");
  const [confirmParentPassword, setConfirmParentPassword] = useState("");
  const [childUsername, setChildUsername] = useState("");
  const [childPassword, setChildPassword] = useState("");
  const [confirmChildPassword, setConfirmChildPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [guestCohort, setGuestCohort] = useState<MasteryCohort | null>(null);
  const [pickedCohort, setPickedCohort] = useState<MasteryCohort | null>(null);
  const [birthYear, setBirthYear] = useState<number | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [focusInvalid, setFocusInvalid] = useState(false);

  useEffect(() => {
    setEmail(readStoredBetaParentEmail() ?? readStoredInviteEmail() ?? "");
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

  useEffect(() => {
    if (!focusInvalid) return;
    const invalid = document.querySelector<HTMLElement>(
      "[data-beta-save-form] [aria-invalid='true'], [data-beta-save-form] [data-beta-cohort-error]",
    );
    invalid?.scrollIntoView({ block: "center", behavior: "smooth" });
    invalid?.focus();
    setFocusInvalid(false);
  }, [focusInvalid, errors]);

  const cohort = guestCohort ?? pickedCohort;

  function clearField(key: keyof FormErrors) {
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }

  function showErrors(next: FormErrors) {
    setErrors(next);
    setFocusInvalid(true);
  }

  function confirmPasswordErrors(kind: "parent" | "learner"): FormErrors {
    const next: FormErrors = {};
    if (kind === "parent") {
      if (!confirmParentPassword) {
        next.confirmParentPassword = "Confirm the parent password.";
      } else if (parentPassword && confirmParentPassword !== parentPassword) {
        next.confirmParentPassword = "Passwords don't match.";
      }
    } else {
      if (!confirmChildPassword) {
        next.confirmChildPassword = "Confirm the learner password.";
      } else if (childPassword && confirmChildPassword !== childPassword) {
        next.confirmChildPassword = "Passwords don't match.";
      }
    }
    return next;
  }

  async function finishChildSession(input: {
    account: Parameters<typeof handoffBetaSaveToChild>[0]["account"];
    childPassword: string;
  }) {
    clearStoredBetaParentEmail();
    try {
      await handoffBetaSaveToChild({
        account: input.account,
        childPassword: input.childPassword,
      });
    } catch {
      // Academy sync applies the child cookie and keeps guest coins on that profile.
    }
    if (input.account.accountStatus === "pending_consent") {
      markExplorerPendingPlayAllowed();
      router.replace(`${ONBOARDING_SIGN_UP_PENDING_PATH}?from=signup`);
    } else {
      router.replace(DASHBOARD_ACADEMY_PATH);
    }
    router.refresh();
  }

  async function handleParentAdultContinue(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: FormErrors = {
      ...betaParentAdultFieldErrors({
        parentEmail: email,
        parentPassword,
        termsAccepted,
      }),
      ...confirmPasswordErrors("parent"),
    };
    if (Object.values(next).some(Boolean)) {
      showErrors(next);
      return;
    }
    setErrors({});
    setParentStep("learner");
  }

  async function handleParentSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitInFlightRef.current) return;

    const next: FormErrors = {
      ...betaLearnerProfileFieldErrors({
        childUsername,
        childPassword,
        cohort,
        birthYear,
        birthYearMessage: BETA_PARENT_BIRTH_YEAR_REQUIRED_ERROR,
      }),
      ...confirmPasswordErrors("learner"),
    };
    if (Object.values(next).some(Boolean)) {
      showErrors(next);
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
        birthYear: birthYear ?? Number.NaN,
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

      await finishChildSession({
        account: result.account,
        childPassword,
      });
    } catch {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
      setErrors({
        form: "We could not finish saving. Check the details and try again.",
      });
    }
  }

  async function handleLearnerProfileContinue(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    const next: FormErrors = {
      ...betaLearnerProfileFieldErrors({
        childUsername,
        childPassword,
        cohort,
        birthYear,
      }),
      ...confirmPasswordErrors("learner"),
    };
    if (Object.values(next).some(Boolean)) {
      showErrors(next);
      return;
    }
    setErrors({});
    setLearnerStep("parent-email");
  }

  async function handleLearnerInviteSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitInFlightRef.current) return;

    const next: FormErrors = {
      ...betaLearnerInviteFieldErrors({
        parentEmail: email,
        childUsername,
        childPassword,
        cohort,
        birthYear,
      }),
    };
    if (Object.values(next).some(Boolean)) {
      showErrors(next);
      return;
    }

    submitInFlightRef.current = true;
    setIsSubmitting(true);
    setErrors({});

    try {
      const result = await saveBetaLearnerInvite({
        parentEmail: email,
        childUsername,
        childPassword,
        cohort: cohort ?? "",
        birthYear: birthYear ?? Number.NaN,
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

      await finishChildSession({
        account: result.account,
        childPassword,
      });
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
          {roleCopy(role, parentStep, learnerStep)}
        </p>
      </div>

      {!role ? (
        <div className="mt-8 space-y-3">
          <h2 className="text-center font-heading text-xl font-extrabold text-nga-primary">
            Parent or learner?
          </h2>
          <Button
            variant="cta"
            fullWidth
            onClick={() => {
              setRole("parent");
              setParentStep("adult");
              setErrors({});
            }}
          >
            Parent
          </Button>
          <Button
            variant="secondary"
            fullWidth
            onClick={() => {
              setRole("learner");
              setLearnerStep("profile");
              setErrors({});
            }}
          >
            Learner
          </Button>
        </div>
      ) : null}

      {role === "parent" && parentStep === "adult" ? (
        <CredentialForm
          data-beta-save-form=""
          className="mt-8 space-y-5"
          onSubmit={handleParentAdultContinue}
          noValidate
        >
          {errors.form ? <FormError>{errors.form}</FormError> : null}
          <ParentEmailField
            email={email}
            error={errors.email}
            onChange={(value) => {
              setEmail(value);
              clearField("email");
            }}
          />
          <PasswordField
            id="parent-password"
            label="Parent password"
            name="parentPassword"
            value={parentPassword}
            error={errors.parentPassword}
            helpId="parent-password-help"
            helpText={ADULT_PASSWORD_TOO_SHORT_ERROR}
            onChange={(value) => {
              setParentPassword(value);
              clearField("parentPassword");
            }}
          />
          <PasswordField
            id="confirm-parent-password"
            label="Confirm parent password"
            name="confirmParentPassword"
            value={confirmParentPassword}
            error={errors.confirmParentPassword}
            onChange={(value) => {
              setConfirmParentPassword(value);
              clearField("confirmParentPassword");
            }}
          />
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
          <Button type="submit" variant="cta" fullWidth disabled={isSubmitting}>
            Continue
          </Button>
          <BackButton
            onClick={() => {
              setRole(null);
              setErrors({});
            }}
          />
        </CredentialForm>
      ) : null}

      {role === "parent" && parentStep === "learner" ? (
        <CredentialForm
          data-beta-save-form=""
          className="mt-8 space-y-5"
          onSubmit={handleParentSave}
          noValidate
        >
          {errors.form ? <FormError>{errors.form}</FormError> : null}
          <LearnerFields
            childUsername={childUsername}
            childPassword={childPassword}
            confirmChildPassword={confirmChildPassword}
            guestCohort={guestCohort}
            pickedCohort={pickedCohort}
            birthYear={birthYear}
            birthYearPrompt={BETA_PARENT_BIRTH_YEAR_PROMPT}
            errors={errors}
            onUsername={(value) => {
              setChildUsername(value);
              clearField("childUsername");
            }}
            onPassword={(value) => {
              setChildPassword(value);
              clearField("childPassword");
            }}
            onConfirm={(value) => {
              setConfirmChildPassword(value);
              clearField("confirmChildPassword");
            }}
            onCohort={(next) => {
              setPickedCohort(next);
              clearField("cohort");
            }}
            onBirthYear={(year) => {
              setBirthYear(year);
              clearField("birthYear");
            }}
          />
          <Button type="submit" variant="cta" fullWidth disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save progress"}
          </Button>
          <BackButton
            onClick={() => {
              setParentStep("adult");
              setErrors({});
            }}
          />
        </CredentialForm>
      ) : null}

      {role === "learner" && learnerStep === "profile" ? (
        <CredentialForm
          data-beta-save-form=""
          className="mt-8 space-y-5"
          onSubmit={handleLearnerProfileContinue}
          noValidate
        >
          {errors.form ? <FormError>{errors.form}</FormError> : null}
          <LearnerFields
            childUsername={childUsername}
            childPassword={childPassword}
            confirmChildPassword={confirmChildPassword}
            guestCohort={guestCohort}
            pickedCohort={pickedCohort}
            birthYear={birthYear}
            birthYearPrompt={BIRTH_YEAR_PROMPT}
            errors={errors}
            onUsername={(value) => {
              setChildUsername(value);
              clearField("childUsername");
            }}
            onPassword={(value) => {
              setChildPassword(value);
              clearField("childPassword");
            }}
            onConfirm={(value) => {
              setConfirmChildPassword(value);
              clearField("confirmChildPassword");
            }}
            onCohort={(next) => {
              setPickedCohort(next);
              clearField("cohort");
            }}
            onBirthYear={(year) => {
              setBirthYear(year);
              clearField("birthYear");
            }}
          />
          <Button type="submit" variant="cta" fullWidth disabled={isSubmitting}>
            Continue
          </Button>
          <BackButton
            onClick={() => {
              setRole(null);
              setErrors({});
            }}
          />
        </CredentialForm>
      ) : null}

      {role === "learner" && learnerStep === "parent-email" ? (
        <CredentialForm
          data-beta-save-form=""
          className="mt-8 space-y-5"
          onSubmit={handleLearnerInviteSave}
          noValidate
        >
          {errors.form ? <FormError>{errors.form}</FormError> : null}
          <p className="font-sans text-sm leading-relaxed text-nga-slate">
            Enter a parent email so we can send them an invite. You do not need
            to create a parent password on this screen.
          </p>
          <ParentEmailField
            email={email}
            error={errors.email}
            onChange={(value) => {
              setEmail(value);
              clearField("email");
            }}
          />
          <Button type="submit" variant="cta" fullWidth disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save progress"}
          </Button>
          <BackButton
            onClick={() => {
              setLearnerStep("profile");
              setErrors({});
            }}
          />
        </CredentialForm>
      ) : null}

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

function roleCopy(
  role: SaveRole | null,
  parentStep: ParentStep,
  learnerStep: LearnerStep,
): string {
  if (!role) {
    return "Keep this guest progress. First tell us who is setting up the login.";
  }
  if (role === "parent" && parentStep === "adult") {
    return "Create the parent login. We will email you to confirm this address.";
  }
  if (role === "parent") {
    return "Create the learner login. Your child keeps playing on their own profile.";
  }
  if (learnerStep === "profile") {
    return "Create the learner login. Next we will email a parent to finish setup.";
  }
  return "A parent still needs to confirm their email. We will send the invite now.";
}

function ParentEmailField({
  email,
  error,
  onChange,
}: {
  email: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const errorId = "parent-email-error";
  return (
    <div className="space-y-2">
      <label
        htmlFor="parent-email"
        className="block font-heading text-sm font-bold text-nga-primary"
      >
        Parent email
      </label>
      <input
        id="parent-email"
        className={pillClass(Boolean(error))}
        type="email"
        name="parentEmail"
        autoComplete="email"
        inputMode="email"
        value={email}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
}

function PasswordField({
  id,
  label,
  name,
  value,
  error,
  helpId,
  helpText,
  onChange,
}: {
  id: string;
  label: string;
  name: string;
  value: string;
  error?: string;
  helpId?: string;
  helpText?: string;
  onChange: (value: string) => void;
}) {
  const errorId = `${id}-error`;
  const lengthError = Boolean(helpText && error === helpText);
  const describedBy = [helpId, error && !lengthError ? errorId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block font-heading text-sm font-bold text-nga-primary">
        {label}
      </label>
      <input
        id={id}
        className={pillClass(Boolean(error))}
        type="password"
        name={name}
        autoComplete="new-password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      />
      {helpText && helpId ? (
        <p
          id={helpId}
          className={cn(
            "font-sans text-sm font-medium",
            lengthError ? "text-[#E11D48]" : "text-nga-slate",
          )}
          role={lengthError ? "alert" : undefined}
          aria-live={lengthError ? "polite" : undefined}
        >
          {helpText}
        </p>
      ) : null}
      {error && !lengthError ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
}

function birthYearOptions(referenceYear = new Date().getFullYear()): number[] {
  const newest = referenceYear - 9;
  const oldest = referenceYear - 31;
  const years: number[] = [];
  for (let year = newest; year >= oldest; year -= 1) years.push(year);
  return years;
}

function LearnerFields({
  childUsername,
  childPassword,
  confirmChildPassword,
  guestCohort,
  pickedCohort,
  birthYear,
  birthYearPrompt,
  errors,
  onUsername,
  onPassword,
  onConfirm,
  onCohort,
  onBirthYear,
}: {
  childUsername: string;
  childPassword: string;
  confirmChildPassword: string;
  guestCohort: MasteryCohort | null;
  pickedCohort: MasteryCohort | null;
  birthYear: number | null;
  birthYearPrompt: string;
  errors: FormErrors;
  onUsername: (value: string) => void;
  onPassword: (value: string) => void;
  onConfirm: (value: string) => void;
  onCohort: (cohort: MasteryCohort) => void;
  onBirthYear: (year: number | null) => void;
}) {
  return (
    <>
      <div className="space-y-2">
        <label
          htmlFor="learner-username"
          className="block font-heading text-sm font-bold text-nga-primary"
        >
          Learner username
        </label>
        <input
          id="learner-username"
          className={pillClass(Boolean(errors.childUsername))}
          type="text"
          name="childUsername"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={childUsername}
          onChange={(event) => onUsername(event.target.value)}
          aria-invalid={errors.childUsername ? true : undefined}
          aria-describedby={errors.childUsername ? "learner-username-error" : undefined}
        />
        {errors.childUsername ? (
          <FieldError id="learner-username-error">{errors.childUsername}</FieldError>
        ) : null}
      </div>

      <PasswordField
        id="learner-password"
        label="Learner password"
        name="childPassword"
        value={childPassword}
        error={errors.childPassword}
        helpId="learner-password-help"
        helpText={LEARNER_PASSWORD_TOO_SHORT_ERROR}
        onChange={onPassword}
      />

      <PasswordField
        id="confirm-learner-password"
        label="Confirm learner password"
        name="confirmChildPassword"
        value={confirmChildPassword}
        error={errors.confirmChildPassword}
        onChange={onConfirm}
      />

      <div className="space-y-2">
        <label
          htmlFor="learner-birth-year"
          className="block font-heading text-sm font-bold text-nga-primary"
        >
          {birthYearPrompt}
        </label>
        <p id="learner-birth-year-help" className="font-sans text-sm text-nga-slate">
          {BIRTH_YEAR_HELPER}
        </p>
        <select
          id="learner-birth-year"
          className={pillClass(Boolean(errors.birthYear))}
          name="birthYear"
          autoComplete="off"
          value={birthYear ?? ""}
          onChange={(event) => {
            const nextYear = Number(event.target.value);
            onBirthYear(
              Number.isInteger(nextYear) && event.target.value !== ""
                ? nextYear
                : null,
            );
          }}
          aria-invalid={errors.birthYear ? true : undefined}
          aria-describedby={
            errors.birthYear
              ? "learner-birth-year-help learner-birth-year-error"
              : "learner-birth-year-help"
          }
        >
          <option value="">Select a year</option>
          {birthYearOptions().map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
        {errors.birthYear ? (
          <FieldError id="learner-birth-year-error">{errors.birthYear}</FieldError>
        ) : null}
      </div>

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
        <div
          data-beta-cohort-picker=""
          data-beta-cohort-error={errors.cohort ? "" : undefined}
          aria-invalid={errors.cohort ? true : undefined}
        >
          <CohortTrackField
            value={pickedCohort}
            onChange={onCohort}
            legend="Learner track"
            hint="Pick the track that matches your child's age."
          />
          {errors.cohort ? (
            <FieldError id="learner-cohort-error">{errors.cohort}</FieldError>
          ) : null}
        </div>
      )}
    </>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p
      id={id}
      className="font-sans text-sm font-medium text-[#E11D48]"
      role="alert"
      aria-live="polite"
    >
      {children}
    </p>
  );
}

function FormError({ children }: { children: string }) {
  return (
    <p className="font-sans text-sm font-medium text-[#E11D48]" role="alert" aria-live="polite">
      {children}
    </p>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="w-full font-heading text-sm font-bold text-nga-primary underline-offset-2 hover:underline"
      onClick={onClick}
    >
      Back
    </button>
  );
}
