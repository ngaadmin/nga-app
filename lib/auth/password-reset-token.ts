import "server-only";

import { createHmac, timingSafeEqual } from "crypto";

export type PasswordResetClaims = {
  userId: string;
  username: string;
  createdAt: string;
};

/** Password reset links remain usable for 1 hour. */
export const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

const TOKEN_PREFIX = "pr1";

export function isPasswordResetTokenUnexpired(createdAtIso: string): boolean {
  const createdAt = Date.parse(createdAtIso);
  if (!Number.isFinite(createdAt)) return false;
  return Date.now() - createdAt <= PASSWORD_RESET_TOKEN_TTL_MS;
}

export type PasswordResetTokenSecretSource =
  | "nga_token_secret"
  | "email_api_secret"
  | "supabase_service_role"
  | "dev_fallback"
  | "missing";

/**
 * Which HMAC secret is available. Never returns the secret itself.
 * Production accepts only NGA_TOKEN_SECRET. The service role key is a
 * database credential and is not a signing secret there.
 */
export function getPasswordResetTokenSecretSource(): PasswordResetTokenSecretSource {
  if (process.env.NGA_TOKEN_SECRET?.trim()) return "nga_token_secret";
  if (process.env.NODE_ENV === "production") return "missing";
  if (process.env.EMAIL_API_SECRET?.trim()) return "email_api_secret";
  if (
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim()
  ) {
    return "supabase_service_role";
  }
  return "dev_fallback";
}

function getTokenSecret(): string {
  const dedicated = process.env.NGA_TOKEN_SECRET?.trim();
  if (dedicated) return dedicated;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NGA_TOKEN_SECRET must be set in production. Password-reset links are not signed with the Supabase service role key.",
    );
  }

  const devFallback =
    process.env.EMAIL_API_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim();
  if (devFallback) return devFallback;

  return "nga-dev-only-token-secret-change-me";
}

function toBase64Url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function fromBase64Url(value: string): string {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signPayload(payloadB64: string): string {
  return createHmac("sha256", getTokenSecret())
    .update(payloadB64)
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Create a signed password-reset token bound to one Auth user. */
export function signPasswordResetToken(claims: PasswordResetClaims): string {
  const body = {
    v: 1 as const,
    i: claims.userId.trim(),
    u: claims.username.trim(),
    c: claims.createdAt,
  };
  const payloadB64 = toBase64Url(JSON.stringify(body));
  const sig = signPayload(payloadB64);
  return `${TOKEN_PREFIX}.${payloadB64}.${sig}`;
}

function parseResetPayload(payloadB64: string): PasswordResetClaims | null {
  try {
    const parsed = JSON.parse(fromBase64Url(payloadB64)) as {
      v?: number;
      i?: string;
      u?: string;
      c?: string;
    };
    if (
      parsed.v !== 1 ||
      typeof parsed.i !== "string" ||
      !parsed.i.trim() ||
      typeof parsed.u !== "string" ||
      !parsed.u.trim() ||
      typeof parsed.c !== "string"
    ) {
      return null;
    }
    return {
      userId: parsed.i.trim(),
      username: parsed.u.trim(),
      createdAt: parsed.c,
    };
  } catch {
    return null;
  }
}

/** Verify signature and return claims, or null if invalid. */
export function verifyPasswordResetToken(
  token: string,
): PasswordResetClaims | null {
  const trimmed = token.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) return null;

  const payloadB64 = parts[1]!;
  const sig = parts[2]!;
  const expected = signPayload(payloadB64);
  if (!safeEqual(sig, expected)) return null;

  return parseResetPayload(payloadB64);
}
