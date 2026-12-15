import { useId } from "react";
import { BETA_TERMS_PATH, TERMS_APP_PATH } from "@/lib/legal/paths";
import { TERMS_PRIVACY_PATH, TERMS_URL } from "@/lib/legal/terms-consent";
import { cn } from "@/lib/utils/cn";

const linkClass =
  "font-semibold text-[#031F82] underline decoration-[#031F82]/40 underline-offset-2 hover:decoration-[#031F82]";

function ConsentLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
    >
      {children}
    </a>
  );
}

/**
 * Shared Terms consent tick box. Starts unticked. Show it only to people
 * who can agree (16+ learners, parents, account managers, teachers).
 * Never render it for a learner under 16.
 */
export function TermsConsentCheckbox({
  checked,
  onChange,
  error,
  disabled,
  id,
  className,
  includeBetaTerms = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string | null;
  disabled?: boolean;
  id?: string;
  className?: string;
  /** Parent save on the beta. Adds the Beta Terms to the agreement. */
  includeBetaTerms?: boolean;
}) {
  const autoId = useId();
  const inputId = id ?? `terms-consent-${autoId}`;
  const errorId = `${inputId}-error`;

  return (
    <div className={cn("space-y-2", className)} data-terms-consent="">
      <div className="flex items-start gap-3">
        <input
          id={inputId}
          name="termsAccepted"
          type="checkbox"
          checked={checked}
          disabled={disabled}
          required
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-[#E5E5E5] text-nga-primary focus:ring-nga-secondary"
        />
        <label
          htmlFor={inputId}
          className="cursor-pointer font-sans text-sm leading-relaxed text-nga-slate"
        >
          {includeBetaTerms ? (
            <>
              The parent agrees to the <ConsentLink href={BETA_TERMS_PATH}>Beta Terms</ConsentLink>, the <ConsentLink href={TERMS_APP_PATH}>Terms and Conditions</ConsentLink> and the <ConsentLink href={TERMS_PRIVACY_PATH}>Privacy Policy</ConsentLink>.
            </>
          ) : (
            <>
              I agree to the <ConsentLink href={TERMS_URL}>Terms and Conditions</ConsentLink> and{" "}
              <ConsentLink href={TERMS_PRIVACY_PATH}>Privacy Policy</ConsentLink>.
            </>
          )}
        </label>
      </div>
      {error ? (
        <p
          id={errorId}
          className="font-sans text-sm font-medium text-[#031F82]"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
