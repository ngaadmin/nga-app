import { recordParentBetaVisit } from "@/lib/beta/record-parent-visit";
import { createClient } from "@/lib/supabase/server";

/**
 * A flagged child opening the dashboard records the linked parent's visit.
 * No signed-in user means a guest, and guests are not tracked.
 */
export async function BetaParentVisit() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    const actorId = data.user?.id;
    if (!actorId) return null;
    await recordParentBetaVisit({ actorId, source: "child_app_open" });
  } catch {
    console.error("[beta-visit] app open was not recorded");
  }
  return null;
}
