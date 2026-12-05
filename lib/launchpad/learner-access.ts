/**
 * Who may enter the signed-in Launchpad.
 *
 * The live column is profiles.account_status (active, pending_consent,
 * declined). Cloud saves are only for a child whose account is active.
 * A pending child may play on this device and keep that play locally until
 * a parent approves. A declined child, and anyone who is not a child, is
 * refused. A missing or unknown status fails closed.
 */

/** A signed-in learner. Parents, teachers, and guests are not learners. */
export function launchpadLearnerRoleAllowed(
  accountRole: string | null | undefined,
): boolean {
  return accountRole === "child";
}

export function launchpadLearnerMayEnterProfile(input: {
  accountRole?: string | null;
  accountStatus?: string | null;
}): boolean {
  if (!launchpadLearnerRoleAllowed(input.accountRole)) return false;
  const status = input.accountStatus?.trim().toLowerCase() ?? "";
  return status === "active";
}

/**
 * Device play. An active child and a child still waiting on parent consent
 * may use Launchpad on this device. Declined and unknown statuses may not.
 * This does not grant a cloud write.
 */
export function launchpadLearnerMayPlayOnDevice(input: {
  accountRole?: string | null;
  accountStatus?: string | null;
}): boolean {
  if (!launchpadLearnerRoleAllowed(input.accountRole)) return false;
  const status = input.accountStatus?.trim().toLowerCase() ?? "";
  return status === "active" || status === "pending_consent";
}
