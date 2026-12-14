import "server-only";

import {
  launchpadLearnerMayEnterProfile,
  launchpadLearnerMayPlayOnDevice,
} from "@/lib/launchpad/learner-access";
import { createClient } from "@/lib/supabase/server";

export { launchpadLearnerRoleAllowed } from "@/lib/launchpad/learner-access";

export type LaunchpadRouteKind = "active" | "pending" | "guest" | "parent" | "denied";

/**
 * Which Launchpad screen this profile gets.
 * Pending children play on the device. Declined children and teachers are denied.
 * A missing profile fails closed.
 */
export function launchpadRouteKindFromProfile(input: {
  signedIn: boolean;
  accountRole?: string | null;
  accountStatus?: string | null;
}): LaunchpadRouteKind {
  if (!input.signedIn) return "guest";
  if (input.accountRole === "parent_master") return "parent";
  if (
    launchpadLearnerMayEnterProfile({
      accountRole: input.accountRole,
      accountStatus: input.accountStatus,
    })
  ) {
    return "active";
  }
  if (
    launchpadLearnerMayPlayOnDevice({
      accountRole: input.accountRole,
      accountStatus: input.accountStatus,
    })
  ) {
    return "pending";
  }
  return "denied";
}

/**
 * The Auth user on this request, read as their own profile row.
 * A parent session stays a parent: this does not follow a linked child.
 * Launchpad requires a child whose profiles.account_status is active.
 */
export async function launchpadLearnerMayEnter(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const { data, error } = await supabase
      .from("profiles")
      .select("account_role, account_status")
      .eq("id", user.id)
      .maybeSingle();
    if (error || !data) return false;
    return launchpadLearnerMayEnterProfile({
      accountRole: data.account_role,
      accountStatus: data.account_status,
    });
  } catch {
    return false;
  }
}

/**
 * True when the signed-in account is a parent. A parent has Launchpad on their
 * bar but is not a learner, so they see the "coming soon" page, not the route.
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
 * The route decision for this request. One profile read.
 * Guests and pending children reach the venture flow. Pending play stays on
 * the device until consent is active. Declined children and teachers do not.
 */
export async function launchpadRouteKind(): Promise<LaunchpadRouteKind> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return "guest";
    const { data, error } = await supabase
      .from("profiles")
      .select("account_role, account_status")
      .eq("id", user.id)
      .maybeSingle();
    if (error || !data) return "denied";
    return launchpadRouteKindFromProfile({
      signedIn: true,
      accountRole: data.account_role,
      accountStatus: data.account_status,
    });
  } catch {
    return "denied";
  }
}

/**
 * True when no Auth user is on this request: a guest trying the app (guest
 * play lives in the browser only) or a visitor with no session. They may look
 * around the Launchpad and play Level 1; the page asks them to create an
 * account to go further. A signed-in child, a teacher, or anyone with a
 * profile is not a guest.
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
