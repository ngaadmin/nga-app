"use client";

import { useEffect, useRef, useState } from "react";
import { CommunityMilestonesSection } from "@/components/community/community-milestones-section";
import { SocialFriendsSection } from "@/components/community/social-friends-section";
import { PremiumUpgradeModal } from "@/components/dashboard/premium-upgrade-modal";
import { LeaderboardLockedCard } from "@/components/privacy/leaderboard-locked-card";
import {
  hasPendingHubIntro,
  subscribeHubIntroQueue,
} from "@/lib/dashboard/intro-queue";
import { useDashboardUser } from "@/lib/dashboard/use-dashboard-user";
import {
  resolveLeaderboardView,
  type LeaderboardAudience,
} from "@/lib/privacy/data-controls";

/** Community hub: leaderboard first, then milestones. Off until a parent or teacher switches it on. */
export function CommunityChallengesPanel({
  access,
}: {
  access: { audience: LeaderboardAudience; enabled: boolean };
}) {
  const { isGuestMode } = useDashboardUser();
  const view = resolveLeaderboardView({
    audience: isGuestMode ? "guest" : access.audience,
    enabled: isGuestMode ? false : access.enabled,
  });
  const dismissedComingSoonRef = useRef(false);
  const [comingSoonOpen, setComingSoonOpen] = useState(false);
  const [queueTick, setQueueTick] = useState(0);

  useEffect(() => subscribeHubIntroQueue(() => setQueueTick((n) => n + 1)), []);

  useEffect(() => {
    if (dismissedComingSoonRef.current) return;
    // One card at a time: wait while the Community first-visit intro is showing.
    if (hasPendingHubIntro()) {
      setComingSoonOpen(false);
      return;
    }
    setComingSoonOpen(true);
  }, [queueTick]);

  function dismissComingSoon() {
    dismissedComingSoonRef.current = true;
    setComingSoonOpen(false);
  }

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col space-y-6 overflow-x-hidden bg-white px-1 py-2 pb-8">
      {view.visible ? (
        <SocialFriendsSection />
      ) : (
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#031F82]">Community</h1>
          <p className="mt-0.5 font-sans text-sm text-[#1E3A5F]">Challenges and the leaderboard.</p>
          <div className="mt-4">
            <LeaderboardLockedCard askButton={view.askButton} />
          </div>
        </div>
      )}
      <CommunityMilestonesSection />
      <PremiumUpgradeModal
        isOpen={comingSoonOpen}
        onClose={dismissComingSoon}
        titleId="community-coming-soon-title"
      />
    </div>
  );
}
