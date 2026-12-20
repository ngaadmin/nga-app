"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";
import {
  DashboardNavPendingProvider,
  DashboardPendingScreen,
} from "@/components/dashboard/dashboard-nav-pending";
import { LessonViewportGuard } from "@/components/academy/lesson/lesson-viewport-guard";
import { DashboardStatusHeader } from "@/components/dashboard/dashboard-status-header";
import { HubIntro } from "@/components/dashboard/hub-intro/hub-intro";
import { hubIntroIdFromPathname } from "@/lib/dashboard/hub-intro/resolve-hub";
import { isDevAcademyDesignShellPath } from "@/lib/academy/lessons/lesson-availability";
import {
  ONBOARDING_ENTRY_PATH,
  readUserSession,
  hasCompletedPersonalizationGate,
} from "@/lib/onboarding/guest-session";
import { syncLocalSessionWithSupabaseAccount } from "@/lib/onboarding/sync-registered-session";
import { cn } from "@/lib/utils/cn";
import { LaunchpadFrameProvider, useLaunchpadFrame } from "@/components/dashboard/launchpad-frame";

type DashboardShellProps = {
  children: React.ReactNode;
};

export function DashboardShell({ children }: DashboardShellProps) {
  return (
    <LaunchpadFrameProvider>
      <DashboardShellFrame>{children}</DashboardShellFrame>
    </LaunchpadFrameProvider>
  );
}

function DashboardShellFrame({ children }: DashboardShellProps) {
  const launchpadFrame = useLaunchpadFrame();
  const router = useRouter();
  const pathname = usePathname();
  const isLessonRoute = pathname.startsWith("/dashboard/academy/lesson/");
  // The shop-front home is the Launchpad screen. The hub intro is a separate
  // first-visit panel and is not part of that screen.
  const isLaunchpadRoute =
    pathname === "/dashboard/launchpad" || pathname.startsWith("/dashboard/launchpad/");
  const hubIntroId = isLessonRoute || isLaunchpadRoute ? null : hubIntroIdFromPathname(pathname);
  const skipOnboardingGate = isDevAcademyDesignShellPath(pathname);

  useEffect(() => {
    if (skipOnboardingGate) return;

    let cancelled = false;

    async function gateDashboard() {
      if (hasCompletedPersonalizationGate(readUserSession())) return;

      const synced = await syncLocalSessionWithSupabaseAccount();
      if (cancelled) return;

      const session = synced ?? readUserSession();
      if (hasCompletedPersonalizationGate(session)) return;

      router.replace(ONBOARDING_ENTRY_PATH);
    }

    void gateDashboard();
    return () => {
      cancelled = true;
    };
  }, [router, skipOnboardingGate]);

  return (
    <DashboardNavPendingProvider>
      <div
        className={cn(
          "flex w-full max-w-full flex-col overflow-hidden bg-white",
          // Lessons pin to the viewport edges and pad by the safe areas only.
          // A flow box sized to 100dvh sat below whatever space the phone
          // reserved at the top and ran off the bottom, cutting Next in half.
          isLessonRoute
            ? "lesson-viewport fixed inset-x-0 bottom-0 top-[var(--nga-survey-nudge-offset,0px)]"
            : "mt-[var(--nga-survey-nudge-offset,0px)] h-[calc(100dvh-var(--nga-survey-nudge-offset,0px))] max-h-[calc(100dvh-var(--nga-survey-nudge-offset,0px))]",
          "print:static print:h-auto print:max-h-none print:overflow-visible",
        )}
        {...(isLessonRoute ? { "data-lesson-viewport": true } : {})}
      >
      {isLessonRoute ? <LessonViewportGuard /> : <DashboardNavigation />}

      <div
        className={cn(
          "flex min-h-0 w-full max-w-full flex-1 flex-col overflow-hidden md:pl-64 print:overflow-visible print:md:pl-0",
        )}
        {...(!isLessonRoute ? { "data-dashboard-hub": true } : {})}
      >
        {!isLessonRoute ? <DashboardStatusHeader /> : null}

        <main
          className={cn(
            "flex min-h-0 flex-1 flex-col overflow-x-hidden",
            isLessonRoute
              ? "overflow-hidden px-0 py-0"
              : launchpadFrame
                ? "overflow-hidden px-0 py-0 pb-[calc(112px+env(safe-area-inset-bottom))] md:pb-6 print:overflow-visible print:p-0"
                : "overflow-y-auto overscroll-y-contain px-4 py-6 pb-[calc(112px+env(safe-area-inset-bottom))] sm:px-6 md:pb-8 print:overflow-visible print:p-0",
          )}
        >
          <DashboardPendingScreen>
            {hubIntroId ? <HubIntro hubId={hubIntroId} /> : null}
            {children}
          </DashboardPendingScreen>
        </main>
      </div>
      </div>
    </DashboardNavPendingProvider>
  );
}
