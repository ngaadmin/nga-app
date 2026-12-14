/**
 * Same shape as the Parent PIN lock: five wrong parent passwords, then a
 * five-minute lock. A correct password clears the counter. The numbers are
 * kept so the product owner can confirm them.
 */
export const PARENT_EMAIL_PASSWORD_MAX_TRIES = 5;
export const PARENT_EMAIL_PASSWORD_LOCK_MS = 5 * 60 * 1000;

export type PasswordAttemptState = {
  failedTries: number;
  lockedUntil: string | null;
};

export function passwordChangeLocked(state: PasswordAttemptState, nowMs: number): boolean {
  if (!state.lockedUntil) return false;
  const until = Date.parse(state.lockedUntil);
  return Number.isFinite(until) && until > nowMs;
}

/**
 * Next counter after a wrong password. A lock that has already expired starts
 * again from zero. The fifth miss locks. Calling this while still locked does
 * not add another miss.
 */
export function nextFailedPasswordAttempt(
  state: PasswordAttemptState,
  nowMs: number,
): PasswordAttemptState & { justLocked: boolean } {
  if (passwordChangeLocked(state, nowMs)) {
    return { ...state, justLocked: true };
  }
  const expired =
    state.lockedUntil !== null &&
    Number.isFinite(Date.parse(state.lockedUntil)) &&
    Date.parse(state.lockedUntil) <= nowMs;
  const base = expired ? 0 : state.failedTries;
  const failedTries = Math.min(PARENT_EMAIL_PASSWORD_MAX_TRIES, base + 1);
  if (failedTries >= PARENT_EMAIL_PASSWORD_MAX_TRIES) {
    return {
      failedTries,
      lockedUntil: new Date(nowMs + PARENT_EMAIL_PASSWORD_LOCK_MS).toISOString(),
      justLocked: true,
    };
  }
  return { failedTries, lockedUntil: null, justLocked: false };
}

export function clearedPasswordAttempts(): PasswordAttemptState {
  return { failedTries: 0, lockedUntil: null };
}
