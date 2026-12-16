import "server-only";

import {
  launchpadEntryForProfile,
  type LaunchpadEntry,
} from "@/lib/launchpad/learner-access";
import { createClient } from "@/lib/supabase/server";

export { launchpadLearnerRoleAllowed } from "@/lib/launchpad/learner-access";

export type LaunchpadDashboardViewer = "learner" | "parent" | "guest" | "blocked";

/**
 * Who `/dashboard/launchpad` renders. An active learner and a parent both get
 * the real venture flow. A guest gets that flow with the account gate after Level 2.
 * Anyone else goes back to the dashboard.
 */
export function resolveLaunchpadDashboardViewer(input: {
  learnerMayEnter: boolean;
  isParent: boolean;
  isGuest: boolean;
}): LaunchpadDashboardViewer {
  if (input.learnerMayEnter) return "learner";
  if (input.isParent) return "parent";
  if (input.isGuest) return "guest";
  return "blocked";
}

/**
 * The Auth user on this request, read as their own profile row.
 * A parent session stays a parent: this does not follow a linked child.
 * Launchpad requires a child whose profiles.account_status is active.
 */
const NO_ENTRY: LaunchpadEntry = { mayEnter: false, levelCap: null };

export async function launchpadLearnerEntry(): Promise<LaunchpadEntry> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NO_ENTRY;
    const { data, error } = await supabase
      .from("profiles")
      .select("account_role, account_status, age_bucket")
      .eq("id", user.id)
      .maybeSingle();
    if (error || !data) return NO_ENTRY;
    return launchpadEntryForProfile({
      accountRole: data.account_role,
      accountStatus: data.account_status,
      ageBucket: data.age_bucket,
    });
  } catch {
    return NO_ENTRY;
  }
}

export async function launchpadLearnerMayEnter(): Promise<boolean> {
  const entry = await launchpadLearnerEntry();
  return entry.mayEnter;
}

/**
 * True when the signed-in account is a parent. A parent has Launchpad on their
 * bar and explores the same venture flow as a learner. Their play stays on
 * this device. It is not a learner save, and it does not follow a linked child.
 */
export async function launchpadViewerIsParent(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const { data } = await supabase
      .from("profiles")
      .select("account_role")
      .eq("id", user.id)
      .maybeSingle();
    return data?.account_role === "parent_master";
  } catch {
    return false;
  }
}

/**
 * True when no Auth user is on this request: a guest trying the app (guest
 * play lives in the browser only) or a visitor with no session. They may look
 * around the Launchpad and play Levels 1 and 2. The next floor asks them to
 * create an account. A signed-in pending or declined child, a teacher, or
 * anyone with a profile that is not an active learner or a parent is not a
 * guest and keeps the redirect.
 */
export async function launchpadViewerIsGuest(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return !user;
  } catch {
    return false;
  }
}
