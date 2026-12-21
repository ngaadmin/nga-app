export const BETA_ANON_DEVICE_ID_KEY = "nga_beta_anon_device_id";
export const BETA_ANON_VISIT_API_PATH = "/api/beta/visit";
export const BETA_ANON_DEVICE_ID_MAX = 64;
export const BETA_ANON_PATH_MAX = 200;
export const BETA_ANON_REFERRER_HOST_MAX = 120;
export const BETA_ANON_UTM_SOURCE_MAX = 80;

export const BETA_ANON_VISIT_STAGES = ["landed", "entered_app", "survey_opened"] as const;
export type BetaAnonVisitStage = (typeof BETA_ANON_VISIT_STAGES)[number];

/** RFC 4122 UUID, versions 1–8, with the IETF variant bits. */
export const BETA_ANON_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const UTM_SOURCE_PATTERN = /^[A-Za-z0-9._-]+$/;
const REFERRER_HOST_PATTERN = /^[A-Za-z0-9.-]+$/;

export type ParsedBetaAnonymousVisit = {
  deviceId: string;
  stage: BetaAnonVisitStage;
  path: string;
  referrerHost: string | null;
  utmSource: string | null;
};

export type BetaAnonymousVisitParseResult =
  | { ok: true; value: ParsedBetaAnonymousVisit }
  | { ok: false; error: string };

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Route only: drop a hash, a query, and trailing slashes. */
export function betaAnonymousVisitPathname(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  let path = trimmed.split("#", 1)[0]?.split("?", 1)[0] ?? "";
  if (!path.startsWith("/")) {
    try {
      path = new URL(trimmed).pathname;
    } catch {
      path = path.startsWith("/") ? path : `/${path}`;
    }
  }
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path;
}

export function isBetaAnonymousVisitUuid(value: string): boolean {
  return value.length <= BETA_ANON_DEVICE_ID_MAX && BETA_ANON_UUID_PATTERN.test(value);
}

export function sanitizeBetaAnonymousVisitPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  const path = betaAnonymousVisitPathname(trimmed);
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (path.length < 1 || path.length > BETA_ANON_PATH_MAX) return null;
  return path;
}

export function sanitizeBetaAnonymousReferrerHost(
  value: unknown,
  sameOriginHost?: string | null,
): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return null;
  const host = value.trim().toLowerCase();
  if (!host || host.length > BETA_ANON_REFERRER_HOST_MAX) return null;
  if (!REFERRER_HOST_PATTERN.test(host)) return null;
  if (host.startsWith(".") || host.endsWith(".") || host.includes("..")) return null;
  const origin = sameOriginHost?.trim().toLowerCase().replace(/:\d+$/, "") ?? "";
  if (origin && (host === origin || host === sameOriginHost?.trim().toLowerCase())) {
    return null;
  }
  return host;
}

export function sanitizeBetaAnonymousUtmSource(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return null;
  const source = value.trim();
  if (!source || source.length > BETA_ANON_UTM_SOURCE_MAX) return null;
  if (!UTM_SOURCE_PATTERN.test(source)) return null;
  return source;
}

/**
 * Funnel stage for a path.
 * Survey beats in-app and landing. Login, signup, and API routes are skipped.
 */
export function betaAnonymousVisitStage(pathname: string): BetaAnonVisitStage | null {
  const path = betaAnonymousVisitPathname(pathname);
  if (!path) return null;
  if (matchesPrefix(path, "/api")) return null;
  if (matchesPrefix(path, "/login") || matchesPrefix(path, "/signup")) return null;
  if (matchesPrefix(path, "/beta/survey")) return "survey_opened";
  if (
    matchesPrefix(path, "/dashboard") ||
    matchesPrefix(path, "/launchpad") ||
    matchesPrefix(path, "/academy")
  ) {
    return "entered_app";
  }
  if (path === "/" || matchesPrefix(path, "/beta")) return "landed";
  return null;
}

export function parseBetaAnonymousVisitBody(
  body: unknown,
  sameOriginHost?: string | null,
): BetaAnonymousVisitParseResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Invalid request." };
  }
  const input = body as Record<string, unknown>;

  if (typeof input.deviceId !== "string" || !isBetaAnonymousVisitUuid(input.deviceId.trim())) {
    return { ok: false, error: "Invalid device id." };
  }

  if (
    typeof input.stage !== "string" ||
    !(BETA_ANON_VISIT_STAGES as readonly string[]).includes(input.stage)
  ) {
    return { ok: false, error: "Invalid stage." };
  }

  const path = sanitizeBetaAnonymousVisitPath(input.path);
  if (!path) return { ok: false, error: "Invalid path." };

  return {
    ok: true,
    value: {
      deviceId: input.deviceId.trim().toLowerCase(),
      stage: input.stage as BetaAnonVisitStage,
      path,
      referrerHost: sanitizeBetaAnonymousReferrerHost(input.referrerHost, sameOriginHost),
      utmSource: sanitizeBetaAnonymousUtmSource(input.utmSource),
    },
  };
}

function randomUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function readStoredId(storage: Storage | undefined): string | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(BETA_ANON_DEVICE_ID_KEY);
    return value && isBetaAnonymousVisitUuid(value) ? value : null;
  } catch {
    return null;
  }
}

function writeStoredId(storage: Storage | undefined, id: string): boolean {
  if (!storage) return false;
  try {
    storage.setItem(BETA_ANON_DEVICE_ID_KEY, id);
    return true;
  } catch {
    return false;
  }
}

let memoryDeviceId: string | null = null;

/** Test helper: drop the in-memory fallback between cases. */
export function resetBetaAnonymousVisitMemoryForTests(): void {
  memoryDeviceId = null;
}

/**
 * Random device id for the anonymous funnel.
 * Prefers localStorage, then sessionStorage, then an in-memory UUID when
 * storage is blocked (Safari private mode and similar).
 */
export function readOrCreateBetaAnonymousDeviceId(): string {
  const fromLocal = readStoredId(typeof localStorage === "undefined" ? undefined : localStorage);
  if (fromLocal) {
    writeStoredId(typeof sessionStorage === "undefined" ? undefined : sessionStorage, fromLocal);
    return fromLocal;
  }

  const fromSession = readStoredId(
    typeof sessionStorage === "undefined" ? undefined : sessionStorage,
  );
  if (fromSession) {
    writeStoredId(typeof localStorage === "undefined" ? undefined : localStorage, fromSession);
    return fromSession;
  }

  if (memoryDeviceId && isBetaAnonymousVisitUuid(memoryDeviceId)) return memoryDeviceId;

  const created = randomUuid();
  const wroteLocal = writeStoredId(
    typeof localStorage === "undefined" ? undefined : localStorage,
    created,
  );
  const wroteSession = writeStoredId(
    typeof sessionStorage === "undefined" ? undefined : sessionStorage,
    created,
  );
  if (!wroteLocal && !wroteSession) memoryDeviceId = created;
  return created;
}

export function betaAnonymousStageSessionKey(stage: BetaAnonVisitStage): string {
  return `nga_beta_anon_sent_${stage}`;
}

const memorySentStages = new Set<string>();

export function resetBetaAnonymousVisitSessionForTests(): void {
  memorySentStages.clear();
}

export function hasSentBetaAnonymousStage(stage: BetaAnonVisitStage): boolean {
  const key = betaAnonymousStageSessionKey(stage);
  if (memorySentStages.has(key)) return true;
  try {
    return sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function markBetaAnonymousStageSent(stage: BetaAnonVisitStage): void {
  const key = betaAnonymousStageSessionKey(stage);
  memorySentStages.add(key);
  try {
    sessionStorage.setItem(key, "1");
  } catch {
    // Private mode can block sessionStorage; the in-memory set still dedupes.
  }
}

export function readBetaAnonymousUtmSource(search: string): string | null {
  try {
    return sanitizeBetaAnonymousUtmSource(new URLSearchParams(search).get("utm_source"));
  } catch {
    return null;
  }
}

export function readBetaAnonymousReferrerHost(
  referrer: string,
  currentHost: string,
): string | null {
  if (!referrer.trim()) return null;
  try {
    const url = new URL(referrer);
    return sanitizeBetaAnonymousReferrerHost(url.hostname, currentHost);
  } catch {
    return null;
  }
}
