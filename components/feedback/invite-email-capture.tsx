"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { rememberInviteEmailFromHash } from "@/lib/feedback/invite-email";

/** Saves `#email=` from the address bar into this tab. Renders nothing. */
export function InviteEmailCapture() {
  const pathname = usePathname();

  useEffect(() => {
    rememberInviteEmailFromHash(window.location.hash);
  }, [pathname]);

  return null;
}
