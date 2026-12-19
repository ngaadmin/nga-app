"use client";

import { ParentApprovalStop } from "@/components/launchpad/venture/parent-approval-stop";

export function ParentApprovalStopPreview() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-white">
      <ParentApprovalStop
        state="pending"
        onBack={() => undefined}
        onRetry={() => undefined}
        previewReach={{
          status: "unverified",
          resendAvailableAt: null,
          requirePassword: false,
          canResend: true,
        }}
      />
    </main>
  );
}
