"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { NextGenAchieversWordmark } from "@/components/brand/nextgen-achievers-wordmark";
import { DashboardNavLink } from "@/components/dashboard/dashboard-nav-link";
import { DASHBOARD_DEFAULT_HREF } from "@/lib/dashboard/navigation";
import { dashboardNavAudience, dashboardNavItemsFor } from "@/lib/dashboard/dashboard-nav-items";
import { useTestingPremiumUnlocked } from "@/lib/dashboard/testing-premium";
import { hasSyncedUserSession, useUserSession } from "@/lib/dashboard/use-user-session";
import { useParentTabAccess } from "@/lib/parent/use-parent-tab-access";
import { zLayerStyle } from "@/lib/ui/layers";

const DESKTOP_NAV_QUERY = "(min-width: 768px)";

function subscribeToDesktopNav(callback: () => void) {
  const media = window.matchMedia(DESKTOP_NAV_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getDesktopNavSnapshot() {
  return window.matchMedia(DESKTOP_NAV_QUERY).matches;
}

function getDesktopNavServerSnapshot() {
  return false;
}

function useIsDesktopNav() {
  return useSyncExternalStore(
    subscribeToDesktopNav,
    getDesktopNavSnapshot,
    getDesktopNavServerSnapshot,
  );
}

export function DashboardNavigation() {
  const isDesktop = useIsDesktopNav();
  const advancedMoneyUnlocked = useTestingPremiumUnlocked();
  const parentTab = useParentTabAccess();
  const session = useUserSession();
  /** Same list for the phone bar and the desktop sidebar (see dashboardNavItemsFor). */
  const sessionReady = hasSyncedUserSession();
  const navItems = dashboardNavItemsFor({
    advancedMoneyUnlocked,
    parentTabEligible: parentTab.eligible,
    isParentProfile: session?.accountRole === "parent_master",
    audience: sessionReady ? dashboardNavAudience(session) : "guest",
    accountStatus: session?.accountStatus,
    sessionReady,
  });

  if (isDesktop) {
    return (
      <aside
        style={zLayerStyle("chrome")}
        className="fixed bottom-0 left-0 top-[var(--nga-survey-nudge-offset,0px)] flex w-64 flex-col border-r border-nga-mist bg-white print:hidden"
      >
        <div className="flex flex-col items-center border-b border-nga-mist px-4 py-6">
          <Link
            href={DASHBOARD_DEFAULT_HREF}
            className="inline-flex items-center justify-center focus-visible:outline-offset-4"
            aria-label="NextGenAchievers Academy map"
          >
            <NextGenAchieversWordmark />
          </Link>
        </div>

        <nav
          className="flex flex-1 flex-col gap-2 overflow-y-auto px-3 py-6"
          aria-label="Main navigation"
        >
          {navItems.map((item) => (
            <DashboardNavLink key={item.id} item={item} variant="sidebar" />
          ))}
        </nav>
      </aside>
    );
  }

  return (
    <nav
      style={zLayerStyle("chrome")}
      data-dashboard-nav
      className="fixed inset-x-0 bottom-0 grid grid-cols-[repeat(auto-fit,minmax(0,1fr))] bg-white pb-[max(6px,env(safe-area-inset-bottom))] shadow-[0_-6px_16px_rgba(3,31,130,0.06)] print:hidden"
      aria-label="Main navigation"
    >
      {navItems.map((item) => (
        <DashboardNavLink
          key={item.id}
          item={item}
          variant="bottom"
          denseLabel={navItems.length > 5}
        />
      ))}
    </nav>
  );
}
