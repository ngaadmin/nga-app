import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VentureFlow } from "@/components/launchpad/venture-test/venture-flow";
import { copyMatrix } from "@/constants/copyMatrix";
import { DASHBOARD_DEFAULT_HREF } from "@/lib/dashboard/navigation";
import {
  launchpadLearnerEntry,
  launchpadViewerIsGuest,
  launchpadViewerIsParent,
  resolveLaunchpadDashboardViewer,
} from "@/lib/launchpad/dashboard-access";
import { loadDashboardLaunchpadVenture } from "@/lib/launchpad/content/dashboard-source";
import type { LaunchpadVentureView } from "@/lib/launchpad/content/venture-view";
import { VENTURE_BLUEPRINTS } from "@/lib/launchpad/venture-blueprints";
import { liveVentureIds } from "@/lib/launchpad/venture-test/launchpad-home-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: copyMatrix.dashboard.launchpad.title,
  description: copyMatrix.dashboard.launchpad.description,
};

/**
 * Launchpad route. Query shortcuts (?complete, ?level, ?rooftop, ?reset,
 * ?venture, ?draft) are not read. Content is loadDashboardLaunchpadVenture.
 * An active learner and a signed-in parent get the full flow. Parent play
 * stays on this device and is not written as a learner save. A guest (no Auth
 * user) gets the same shop front and can play Levels 1 and 2. The next floor
 * asks them to create an account.
 */
export default async function LaunchpadPage() {
  const entry = await launchpadLearnerEntry();
  const learnerMayEnter = entry.mayEnter;
  const isParent = !learnerMayEnter && (await launchpadViewerIsParent());
  const isGuest = !learnerMayEnter && !isParent && (await launchpadViewerIsGuest());
  const viewer = resolveLaunchpadDashboardViewer({
    learnerMayEnter,
    isParent,
    isGuest,
  });
  if (viewer === "blocked") redirect(DASHBOARD_DEFAULT_HREF);

  const ids = liveVentureIds();
  const loads = await Promise.all(ids.map((id) => loadDashboardLaunchpadVenture(id)));
  const ventures: Record<string, LaunchpadVentureView> = {};
  const ventureTitles: Record<string, string> = {};
  for (let i = 0; i < ids.length; i += 1) {
    const id = ids[i]!;
    const load = loads[i]!;
    ventures[id] = load.ok
      ? {
          ok: true,
          payload: load.venture,
          versionId: load.versionId,
          contentHash: load.contentHash,
          source: load.source,
        }
      : { ok: false };
    ventureTitles[id] = VENTURE_BLUEPRINTS.find((venture) => venture.id === id)?.title ?? id;
  }

  return (
    <VentureFlow
      live
      guest={viewer === "guest"}
      levelCap={viewer === "learner" ? entry.levelCap : null}
      parentExplore={viewer === "parent"}
      initialVentureId={null}
      ventureTitles={ventureTitles}
      ventures={ventures}
      reset={false}
    />
  );
}
