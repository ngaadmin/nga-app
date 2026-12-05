import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VentureFlow } from "@/components/launchpad/venture-test/venture-flow";
import { copyMatrix } from "@/constants/copyMatrix";
import { DASHBOARD_DEFAULT_HREF } from "@/lib/dashboard/navigation";
import { launchpadRouteKind } from "@/lib/launchpad/dashboard-access";
import { LaunchpadDashboard } from "@/components/dashboard/launchpad/launchpad-dashboard";
import { loadDashboardLaunchpadVenture } from "@/lib/launchpad/content/dashboard-source";
import type { LaunchpadVentureView } from "@/lib/launchpad/content/venture-view";
import { VENTURE_BLUEPRINTS } from "@/lib/launchpad/venture-blueprints";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: copyMatrix.dashboard.launchpad.title,
  description: copyMatrix.dashboard.launchpad.description,
};

const DOG_WALKING_ID = "dog-walking";

/**
 * Launchpad route. Query shortcuts (?complete, ?level, ?rooftop, ?reset,
 * ?venture, ?draft) are not read. Content is loadDashboardLaunchpadVenture.
 * An active learner gets the full flow, saved with the account once consent
 * is in place. A child waiting on a parent gets the same flow on this device
 * only. A guest (no Auth user) gets the shop front and can play Level 1;
 * Level 2 asks them to create an account.
 */
export default async function LaunchpadPage() {
  const kind = await launchpadRouteKind();
  if (kind === "parent") {
    return (
      <div className="mx-auto flex min-h-0 w-full min-w-0 max-w-md flex-1 flex-col bg-white">
        <LaunchpadDashboard />
      </div>
    );
  }
  if (kind === "denied") redirect(DASHBOARD_DEFAULT_HREF);
  const guest = kind === "guest";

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
      guest={guest}
      initialVentureId={null}
      ventureTitles={{ [DOG_WALKING_ID]: title }}
      ventures={{ [DOG_WALKING_ID]: view }}
      reset={false}
    />
  );
}
