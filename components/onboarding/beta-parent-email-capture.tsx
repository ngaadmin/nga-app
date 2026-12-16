"use client";

import { useLayoutEffect } from "react";
import { takeBetaParentEmailPrefill } from "@/lib/onboarding/beta-parent-email";

/** Stores `#email=` from the guest start link, then removes it from the address bar. */
export function BetaParentEmailCapture() {
  useLayoutEffect(() => {
    takeBetaParentEmailPrefill();
  }, []);
  return null;
}
