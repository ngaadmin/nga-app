import { ACADEMY_FIRST_LESSON_OPENED_KEY } from "@/lib/dashboard/academy-first-lesson-opened";
import { ACADEMY_TESTING_COMPLETE_SEEN_KEY } from "@/lib/dashboard/academy-testing-cutoff";
import { ACADEMY_PROGRESS_STORAGE_KEY } from "@/lib/dashboard/academy-progress-storage";
import { DASHBOARD_WALLET_STORAGE_KEY } from "@/lib/dashboard/dashboard-wallet-storage";
import { LEARNING_STREAK_STORAGE_KEY } from "@/lib/dashboard/streak-practice";
import { CURRENCY_PREFERENCE_STORAGE_KEY } from "@/lib/dashboard/currency/currency-storage";
import { PARENT_PIN_STORAGE_KEY } from "@/lib/dashboard/parent-pin";
import { TESTING_PREMIUM_STORAGE_KEY } from "@/lib/dashboard/testing-premium";
import { VAULT_SKILL_PROGRESS_STORAGE_KEY } from "@/lib/dashboard/vault-skill-progress-storage";
import { VAULT_ADD_MONEY_INTRO_SEEN_KEY } from "@/lib/dashboard/vault/add-money-intro";
import { HUB_INTRO_SEEN_STORAGE_KEY } from "@/lib/dashboard/hub-intro/storage";
import { VAULT_PROFILE_STORAGE_KEY, VAULT_SESSION_STORAGE_KEY } from "@/lib/dashboard/vault/vault-profile-storage";
import { GUEST_DEVICE_META_KEY, wipeGuestDeviceProgress } from "@/lib/dev/guest-device-store";
import { BETA_PARENT_EMAIL_STORAGE_KEY } from "@/lib/onboarding/beta-parent-email";
import { GUEST_SESSION_STORAGE_KEY, readUserSession } from "@/lib/onboarding/guest-session";
import { GENERIC_PROFILE_POOL_STORAGE_KEY } from "@/lib/onboarding/generic-profile-id";
import { GUEST_PROGRESS_SNAPSHOT_KEY } from "@/lib/onboarding/guest-progress-snapshot";
import {
  ACCOUNT_PROGRESS_CACHE_KEY,
  persistAccountProgressCacheFromLive,
} from "@/lib/dashboard/account-progress-local";
import {
  GUEST_MEDALS_TIP_DISMISSED_KEY,
  PAGE_INTRO_SEEN_BY_ACCOUNT_KEY,
} from "@/lib/dashboard/page-intro-seen";
import {
  EXPLORER_PENDING_PLAY_OK_KEY,
  isExplorerPendingConsent,
} from "@/lib/onboarding/explorer-pending-consent";
import { PARENT_FIRST_WELCOME_KEY } from "@/lib/onboarding/parent-first-welcome";
import { RECORDING_SUPPRESS_INTRO_FLAG_KEY } from "@/lib/recording/suppress-intro-flag";
import { PENDING_PARENT_CONSENT_KEY } from "@/lib/onboarding/parent-consent-pending";
import { REGISTERED_ACCOUNTS_STORAGE_KEY } from "@/lib/onboarding/registered-accounts";
import { clearAllPersistedNgaKeys, removePersisted } from "@/lib/dev/client-persist";

/** All sessionStorage keys written by the guest-phase app shell. */
export const APP_SESSION_STORAGE_KEYS = [
  GUEST_SESSION_STORAGE_KEY,
  "nga_ghost_session", // legacy guest session key
  GENERIC_PROFILE_POOL_STORAGE_KEY,
  GUEST_PROGRESS_SNAPSHOT_KEY,
  PENDING_PARENT_CONSENT_KEY,
  EXPLORER_PENDING_PLAY_OK_KEY,
  DASHBOARD_WALLET_STORAGE_KEY,
  LEARNING_STREAK_STORAGE_KEY,
  "nga_daily_streak_lock_in_seen_v1",
  CURRENCY_PREFERENCE_STORAGE_KEY,
  ACADEMY_PROGRESS_STORAGE_KEY,
  ACADEMY_FIRST_LESSON_OPENED_KEY,
  ACADEMY_TESTING_COMPLETE_SEEN_KEY,
  VAULT_SKILL_PROGRESS_STORAGE_KEY,
  VAULT_ADD_MONEY_INTRO_SEEN_KEY,
  HUB_INTRO_SEEN_STORAGE_KEY,
  VAULT_SESSION_STORAGE_KEY,
  VAULT_PROFILE_STORAGE_KEY,
  PARENT_PIN_STORAGE_KEY,
  TESTING_PREMIUM_STORAGE_KEY,
  GUEST_DEVICE_META_KEY,
] as const;

/** Keys that must survive logout so returning users can log back in. */
const PRESERVED_ON_LOGOUT_KEYS = [
  BETA_PARENT_EMAIL_STORAGE_KEY,
  REGISTERED_ACCOUNTS_STORAGE_KEY,
  ACCOUNT_PROGRESS_CACHE_KEY,
  PARENT_FIRST_WELCOME_KEY,
  PAGE_INTRO_SEEN_BY_ACCOUNT_KEY,
  GUEST_MEDALS_TIP_DISMISSED_KEY,
  // TODO: remove after recordings — keep ?recording=1 for the rest of this tab.
  RECORDING_SUPPRESS_INTRO_FLAG_KEY,
] as const;

/** Removes active session artifacts while preserving durable registered accounts. */
export function clearAllAppSessionState(): void {
  if (typeof window === "undefined") return;

  const session = readUserSession();
  if (session?.accessMode === "registered" && !isExplorerPendingConsent(session)) {
    persistAccountProgressCacheFromLive({
      userId: session.supabaseUserId,
      username: session.username,
    });
  }

  wipeGuestDeviceProgress();

  for (const key of APP_SESSION_STORAGE_KEYS) {
    removePersisted(key);
    window.localStorage.removeItem(key);
  }

  clearAllPersistedNgaKeys([...PRESERVED_ON_LOGOUT_KEYS]);
}
