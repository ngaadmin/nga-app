"use client";

import { useEffect } from "react";
import { purgeExpiredPendingParentConsents } from "@/lib/onboarding/parent-consent-pending";

/**
 * Renders nothing. On load it removes expired pending parent consents from
 * this browser's storage, so a parent email never outlives the 24 hour window.
 */
export function PendingConsentSweep() {
  useEffect(() => {
    try {
      purgeExpiredPendingParentConsents();
    } catch {
      // Storage can be blocked. Nothing to clean then.
    }
  }, []);
  return null;
}
