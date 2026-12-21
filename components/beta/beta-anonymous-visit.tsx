"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  BETA_ANON_VISIT_API_PATH,
  betaAnonymousVisitPathname,
  betaAnonymousVisitStage,
  hasSentBetaAnonymousStage,
  markBetaAnonymousStageSent,
  readBetaAnonymousReferrerHost,
  readBetaAnonymousUtmSource,
  readOrCreateBetaAnonymousDeviceId,
} from "@/lib/beta/anonymous-visit";

/**
 * Cookieless anonymous beta funnel ping.
 * One fire-and-forget POST per stage per tab session. No PII.
 */
export function BetaAnonymousVisit() {
  const pathname = usePathname() ?? "";

  useEffect(() => {
    const path = betaAnonymousVisitPathname(pathname || window.location.pathname);
    const stage = betaAnonymousVisitStage(path);
    if (!stage) return;
    if (hasSentBetaAnonymousStage(stage)) return;

    markBetaAnonymousStageSent(stage);

    const deviceId = readOrCreateBetaAnonymousDeviceId();
    const referrerHost = readBetaAnonymousReferrerHost(
      document.referrer,
      window.location.hostname,
    );
    const utmSource = readBetaAnonymousUtmSource(window.location.search);

    void fetch(BETA_ANON_VISIT_API_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId,
        stage,
        path,
        referrerHost,
        utmSource,
      }),
      keepalive: true,
    }).catch(() => {
      // Network errors must never surface in the UI.
    });
  }, [pathname]);

  return null;
}
