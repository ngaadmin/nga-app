import { createHash, randomBytes } from "crypto";

/** Verify links stay valid long enough to resend. They do not lock the child out. */
export const PARENT_EMAIL_TOKEN_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export function generateParentEmailToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashParentEmailToken(token: string): string {
  return createHash("sha256").update(token.trim(), "utf8").digest("hex");
}
