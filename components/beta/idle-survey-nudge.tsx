"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { copyMatrix } from "@/constants/copyMatrix";
import { feedbackPathname } from "@/lib/feedback/feedback-rules";
import {
  BETA_IDLE_SURVEY_NUDGE_MS,
  BETA_SURVEY_PATH,
  isBetaSurveyNudgeEnabled,
  isDocumentHidden,
  isIdleSurveyNudgeExcludedPath,
  isIdleSurveyNudgeSuppressed,
  isSurveyNudgeModalOpen,
  markBetaSurveyStarted,
  markIdleSurveyNudgeShown,
} from "@/lib/beta/survey-nudge";
import { LAYER_CLASS } from "@/lib/ui/layers";
import { cn } from "@/lib/utils/cn";

const copy = copyMatrix.survey.nudge;

const ACTIVITY_LISTENER: AddEventListenerOptions = { capture: true, passive: true };
const WHEEL_LISTENER: AddEventListenerOptions = { passive: true };

function browserAddress(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

type IdleSurveyNudgeProps = {
  /** Override for tests. Defaults to the beta-shell flag. */
  enabled?: boolean;
};

export function IdleSurveyNudge({ enabled = isBetaSurveyNudgeEnabled() }: IdleSurveyNudgeProps) {
  const pathname = usePathname() ?? "";
  const [browserPath, setBrowserPath] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [deferred, setDeferred] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);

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
  const excluded =
    isIdleSurveyNudgeExcludedPath(pathname) ||
    (fromBrowser != null && isIdleSurveyNudgeExcludedPath(fromBrowser));
  const active = enabled && !excluded && Boolean(route || fromBrowser);

  const visibleRef = useRef(false);
  const deferredRef = useRef(false);
  const armedHiddenRef = useRef(false);
  const firedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  visibleRef.current = visible;
  deferredRef.current = deferred;

  const clearIdleTimer = useCallback(() => {
    if (timerRef.current == null) return;
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const revealBanner = useCallback(() => {
    if (!activeRef.current || visibleRef.current) return;
    if (isIdleSurveyNudgeSuppressed()) return;
    if (isDocumentHidden()) {
      armedHiddenRef.current = true;
      deferredRef.current = false;
      setDeferred(false);
      return;
    }
    if (isSurveyNudgeModalOpen()) {
      deferredRef.current = true;
      setDeferred(true);
      return;
    }
    deferredRef.current = false;
    armedHiddenRef.current = false;
    firedRef.current = true;
    setDeferred(false);
    markIdleSurveyNudgeShown();
    setVisible(true);
  }, []);

  const requestShow = useCallback(() => {
    if (!activeRef.current || firedRef.current || visibleRef.current) return;
    if (isIdleSurveyNudgeSuppressed()) return;
    clearIdleTimer();
    firedRef.current = true;
    if (isDocumentHidden()) {
      armedHiddenRef.current = true;
      return;
    }
    revealBanner();
  }, [clearIdleTimer, revealBanner]);

  const startIdleTimer = useCallback(() => {
    clearIdleTimer();
    if (!activeRef.current || firedRef.current || visibleRef.current) return;
    if (isIdleSurveyNudgeSuppressed()) return;
    if (isDocumentHidden()) return;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      requestShow();
    }, BETA_IDLE_SURVEY_NUDGE_MS);
  }, [clearIdleTimer, requestShow]);

  useEffect(() => {
    if (!active) {
      clearIdleTimer();
      deferredRef.current = false;
      armedHiddenRef.current = false;
      setDeferred(false);
      if (visibleRef.current) setVisible(false);
      return;
    }
    if (isIdleSurveyNudgeSuppressed()) {
      clearIdleTimer();
      return;
    }

    const onActivity = () => {
      if (firedRef.current || visibleRef.current || deferredRef.current) return;
      if (armedHiddenRef.current) return;
      startIdleTimer();
    };

    const onMouseLeave = (event: MouseEvent) => {
      if (event.clientY > 0) return;
      if (isDocumentHidden()) return;
      requestShow();
    };

    const onHidden = () => {
      clearIdleTimer();
      if (firedRef.current || visibleRef.current) return;
      if (isIdleSurveyNudgeSuppressed()) return;
      requestShow();
    };

    const onVisible = () => {
      if (isDocumentHidden()) return;
      if (armedHiddenRef.current || deferredRef.current) {
        armedHiddenRef.current = false;
        revealBanner();
        return;
      }
      if (!firedRef.current && !visibleRef.current) startIdleTimer();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        onHidden();
        return;
      }
      onVisible();
    };

    const onPageHide = () => {
      clearIdleTimer();
      if (firedRef.current || visibleRef.current) return;
      if (isIdleSurveyNudgeSuppressed()) return;
      firedRef.current = true;
      armedHiddenRef.current = true;
    };

    const onPageShow = () => {
      onVisible();
    };

    window.addEventListener("pointerdown", onActivity, ACTIVITY_LISTENER);
    window.addEventListener("touchstart", onActivity, ACTIVITY_LISTENER);
    window.addEventListener("keydown", onActivity, ACTIVITY_LISTENER);
    window.addEventListener("scroll", onActivity, ACTIVITY_LISTENER);
    window.addEventListener("wheel", onActivity, WHEEL_LISTENER);
    document.addEventListener("mouseleave", onMouseLeave);
    document.documentElement.addEventListener("mouseleave", onMouseLeave);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);

    if (!firedRef.current && !visibleRef.current && !armedHiddenRef.current) {
      startIdleTimer();
    }

    return () => {
      clearIdleTimer();
      window.removeEventListener("pointerdown", onActivity, ACTIVITY_LISTENER);
      window.removeEventListener("touchstart", onActivity, ACTIVITY_LISTENER);
      window.removeEventListener("keydown", onActivity, ACTIVITY_LISTENER);
      window.removeEventListener("scroll", onActivity, ACTIVITY_LISTENER);
      window.removeEventListener("wheel", onActivity, WHEEL_LISTENER);
      document.removeEventListener("mouseleave", onMouseLeave);
      document.documentElement.removeEventListener("mouseleave", onMouseLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [active, clearIdleTimer, requestShow, revealBanner, startIdleTimer]);

  useEffect(() => {
    if (!active || !deferred) return;
    const tryReveal = () => {
      if (!deferredRef.current && !armedHiddenRef.current) return;
      if (isDocumentHidden()) return;
      revealBanner();
    };
    const observer = new MutationObserver(tryReveal);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["role", "aria-modal"],
    });
    tryReveal();
    return () => observer.disconnect();
  }, [active, deferred, revealBanner]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!visible) {
      root.style.removeProperty("--nga-survey-nudge-offset");
      return;
    }
    const sync = () => {
      const height = bannerRef.current?.getBoundingClientRect().height ?? 0;
      root.style.setProperty("--nga-survey-nudge-offset", `${Math.ceil(height)}px`);
    };
    sync();
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("resize", sync);
      root.style.removeProperty("--nga-survey-nudge-offset");
    };
  }, [visible]);

  const dismiss = () => {
    setVisible(false);
  };

  const onTakeSurvey = () => {
    markBetaSurveyStarted();
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      ref={bannerRef}
      role="status"
      data-testid="idle-survey-nudge"
      className={cn(
        "fixed inset-x-0 top-0 bg-white print:hidden",
        "px-3 pt-[max(0.5rem,env(safe-area-inset-top,0px))] pb-2 md:px-6",
        LAYER_CLASS.chrome,
      )}
    >
      <div className="mx-auto flex w-full max-w-[640px] items-center gap-2 rounded-[16px] bg-[#031F82] px-3 py-2.5 text-white shadow-[0_8px_24px_-8px_rgba(3,31,130,0.45)] md:gap-3 md:px-4">
        <p className="min-w-0 flex-1 font-heading text-[13px] font-semibold leading-snug md:text-sm">
          {copy.message}
        </p>
        <Link
          href={BETA_SURVEY_PATH}
          onClick={onTakeSurvey}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#FFA503] px-3 font-heading text-sm font-bold text-[#031F82] outline-none focus-visible:ring-2 focus-visible:ring-[#0CC1E0] focus-visible:ring-offset-2 focus-visible:ring-offset-[#031F82]"
        >
          {copy.cta}
        </Link>
        <button
          type="button"
          onClick={dismiss}
          aria-label={copy.dismiss}
          className="grid size-10 shrink-0 place-items-center rounded-full border-0 bg-transparent text-[22px] leading-none text-white hover:bg-white/10"
        >
          ×
        </button>
      </div>
    </div>
  );
}
