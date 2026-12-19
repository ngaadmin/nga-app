import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ParentApprovalStopPreview } from "./preview";
import { isVentureTestEnabled } from "@/lib/launchpad/venture-test/venture-test-gate";

export const metadata: Metadata = {
  title: "Level 4 parent check in (test)",
  description: "TEST-ONLY preview of the Level 4 parent check in screen.",
  robots: { index: false, follow: false },
};

/** TEST-ONLY route. Local dev and Vercel preview only. */
export default function TestParentCheckInPage() {
  if (!isVentureTestEnabled()) notFound();
  return <ParentApprovalStopPreview />;
}
