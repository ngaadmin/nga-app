import { NextResponse } from "next/server";
import { verifyResendWebhook } from "@/lib/email/resend-webhook";
import { applyParentEmailBounce } from "@/lib/parent-email/actions";

export const runtime = "nodejs";

/** Resend email.bounced. The signing secret stays in RESEND_WEBHOOK_SECRET. */
export async function POST(request: Request) {
  const payload = await request.text();
  const verified = verifyResendWebhook({
    payload,
    headers: {
      id: request.headers.get("svix-id"),
      timestamp: request.headers.get("svix-timestamp"),
      signature: request.headers.get("svix-signature"),
    },
    secret: process.env.RESEND_WEBHOOK_SECRET?.trim() ?? "",
  });
  if (!verified.ok) {
    return NextResponse.json(
      { ok: false },
      { status: verified.reason === "missing-secret" ? 401 : 400 },
    );
  }
  let event: unknown;
  try {
    event = JSON.parse(payload);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  try {
    const applied = await applyParentEmailBounce(event);
    return NextResponse.json({ ok: true, applied });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
