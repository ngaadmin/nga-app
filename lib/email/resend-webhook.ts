import { createHmac, timingSafeEqual } from "crypto";

const TOLERANCE_SECONDS = 5 * 60;

export type ResendWebhookHeaders = {
  id: string | null;
  timestamp: string | null;
  signature: string | null;
};

/**
 * Svix signature used by Resend. The secret is `whsec_` plus base64 key bytes.
 * Compare the raw body. Do not parse JSON before this check.
 */
export function verifyResendWebhook(input: {
  payload: string;
  headers: ResendWebhookHeaders;
  secret: string;
  nowSeconds?: number;
}): { ok: true } | { ok: false; reason: "missing-secret" | "missing-headers" | "stale" | "bad-signature" } {
  const secret = input.secret.trim();
  if (!secret) return { ok: false, reason: "missing-secret" };
  const id = input.headers.id?.trim() ?? "";
  const timestamp = input.headers.timestamp?.trim() ?? "";
  const signature = input.headers.signature?.trim() ?? "";
  if (!id || !timestamp || !signature) return { ok: false, reason: "missing-headers" };
  const stamped = Number(timestamp);
  if (!Number.isFinite(stamped)) return { ok: false, reason: "missing-headers" };
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - stamped) > TOLERANCE_SECONDS) return { ok: false, reason: "stale" };

  const encoded = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret;
  const key = Buffer.from(encoded, "base64");
  if (key.length === 0) return { ok: false, reason: "bad-signature" };
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${input.payload}`).digest("base64");
  const expectedBuf = Buffer.from(expected);
  const match = signature.split(" ").some((part) => {
    const value = part.split(",")[1] ?? "";
    const actual = Buffer.from(value);
    return actual.length === expectedBuf.length && timingSafeEqual(actual, expectedBuf);
  });
  if (!match) return { ok: false, reason: "bad-signature" };
  return { ok: true };
}
