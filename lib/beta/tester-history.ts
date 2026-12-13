import type { TesterStep } from "@/lib/beta/start-copy";

/** History state key for the current instructions screen. */
export const TESTER_STEP_STATE_KEY = "testerStep";

export function isTesterStep(value: unknown): value is TesterStep {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

export function readTesterStep(state: unknown): TesterStep | null {
  if (!state || typeof state !== "object") return null;
  const value = (state as Record<string, unknown>)[TESTER_STEP_STATE_KEY];
  return isTesterStep(value) ? value : null;
}

/**
 * Copies the current history state and records the screen.
 * The URL, including `#email=`, is left untouched.
 */
export function historyStateWithStep(
  state: unknown,
  step: TesterStep,
): Record<string, unknown> {
  const base =
    state && typeof state === "object" ? { ...(state as Record<string, unknown>) } : {};
  base[TESTER_STEP_STATE_KEY] = step;
  return base;
}
