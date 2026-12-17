import type { Metadata } from "next";
import { DASHBOARD_VENTURE_ID } from "@/lib/launchpad/kits/registry";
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

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: copyMatrix.dashboard.launchpad.title,
  description: copyMatrix.dashboard.launchpad.description,
};

const DOG_WALKING_ID = DASHBOARD_VENTURE_ID;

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

  const load = await loadDashboardLaunchpadVenture(DOG_WALKING_ID);
  const view: LaunchpadVentureView = load.ok
    ? {
        ok: true,
        payload: load.venture,
        versionId: load.versionId,
        contentHash: load.contentHash,
        source: load.source,
      }
    : { ok: false };
  const title = VENTURE_BLUEPRINTS.find((venture) => venture.id === DOG_WALKING_ID)?.title ?? DOG_WALKING_ID;

  return (
    <VentureFlow
      live
      guest={viewer === "guest"}
      levelCap={viewer === "learner" ? entry.levelCap : null}
      parentExplore={viewer === "parent"}
      initialVentureId={null}
      ventureTitles={{ [DOG_WALKING_ID]: title }}
      ventures={{ [DOG_WALKING_ID]: view }}
      reset={false}
    />
  );
}
