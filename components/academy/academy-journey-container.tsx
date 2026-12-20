"use client";

import { useCallback, useEffect, useState } from "react";
import { AcademyJourney } from "@/components/academy/academy-journey";
import { AcademyTestingCompleteModal } from "@/components/academy/academy-testing-complete-modal";
import { ParentEmailReach } from "@/components/parent-email/parent-email-reach";
import { readAcademyMilestones } from "@/lib/dashboard/academy-progress-storage";
import {
  markAcademyTestingCompletePopupDismissed,
  shouldShowAcademyTestingCompletePopup,
} from "@/lib/dashboard/academy-testing-cutoff";
import { ACCOUNT_PROGRESS_RESTORED_EVENT } from "@/lib/dashboard/account-progress-dirty";
import { LEARNING_PROGRESS_RESET_EVENT } from "@/lib/dashboard/learning-progress-reset";
import type { AcademyLessonMilestoneNode } from "@/lib/dashboard/academy-state";

export function AcademyJourneyContainer() {
  const [milestones, setMilestones] = useState<
    readonly AcademyLessonMilestoneNode[]
  >([]);
  const [hydrated, setHydrated] = useState(false);
  const [testingCompleteOpen, setTestingCompleteOpen] = useState(false);

  useEffect(() => {
    function refreshMilestones() {
      setMilestones(readAcademyMilestones());
    }

    refreshMilestones();
    setHydrated(true);
    window.addEventListener(LEARNING_PROGRESS_RESET_EVENT, refreshMilestones);
    window.addEventListener(ACCOUNT_PROGRESS_RESTORED_EVENT, refreshMilestones);
    return () => {
      window.removeEventListener(LEARNING_PROGRESS_RESET_EVENT, refreshMilestones);
      window.removeEventListener(ACCOUNT_PROGRESS_RESTORED_EVENT, refreshMilestones);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!shouldShowAcademyTestingCompletePopup(milestones)) {
      setTestingCompleteOpen(false);
      return;
    }

    // Wait a tick so the lesson Continue tap cannot land on this card.
    const timeoutId = window.setTimeout(() => {
      if (shouldShowAcademyTestingCompletePopup(readAcademyMilestones())) {
        setTestingCompleteOpen(true);
      }
    }, 80);
    return () => window.clearTimeout(timeoutId);
  }, [hydrated, milestones]);

  const dismissTestingComplete = useCallback(() => {
    markAcademyTestingCompletePopupDismissed();
    setTestingCompleteOpen(false);
  }, []);

  if (!hydrated) {
    return (
      <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col bg-white" />
    );
  }

  return (
    <>
      <ParentEmailReach placement="academy" />
      <AcademyJourney milestones={milestones} />
      <AcademyTestingCompleteModal
        isOpen={testingCompleteOpen}
        onClose={dismissTestingComplete}
      />
    </>
  );
}
