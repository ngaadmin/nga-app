import { clientIpKey } from "@/lib/auth/request-guard";
import { consumeSharedRateLimit } from "@/lib/auth/shared-rate-limit";
import { acceptInboundUsage } from "@/lib/usage/inbound-usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_CHARS = 512;

/**
 * Per IP, per minute. High on purpose: a whole class can share one school
 * address and each learner sends a beacon per lesson event. It only stops
 * bulk flooding from one address.
 */
const USAGE_IP_LIMIT = 600;
const USAGE_IP_WINDOW_MS = 60_000;

/**
 * Activity beacon. sendBeacon cannot call a server action.
 * Guests become a count. Signed-in learners get a usage_events row.
 * The response is empty either way.
 */
export async function POST(request: Request) {
  try {
    const ipLimit = await consumeSharedRateLimit(
      `usage-event:ip:${clientIpKey(request)}`,
      USAGE_IP_LIMIT,
      USAGE_IP_WINDOW_MS,
    );
    if (!ipLimit.allowed) {
      // Same empty answer as a normal beacon, so a flooder learns nothing.
      return new Response(null, { status: 204 });
    }
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) {
      return new Response(null, { status: 204 });
    }
    let body: unknown;
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      return new Response(null, { status: 204 });
    }
    await acceptInboundUsage(body, (name) => request.headers.get(name));
  } catch {
    // A beacon must not surface a storage failure.
  }
  return new Response(null, { status: 204 });
}
