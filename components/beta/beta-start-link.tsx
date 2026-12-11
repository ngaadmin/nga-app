"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { BETA_START_COPY } from "@/lib/beta/start-copy";
import { onboardingStartHrefFromHash } from "@/lib/beta/start-link";
import { cn } from "@/lib/utils/cn";

const startHereClass =
  "inline-flex h-[52px] min-h-[52px] w-full items-center justify-center rounded-[12px] bg-[#FFC93C] px-7 font-heading text-[16px] font-bold text-[#031F82] shadow-[0_2px_0_#d9a12a] hover:bg-[#FFD66B] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#031F82] min-[721px]:w-auto min-[721px]:min-w-[220px]";

function subscribeToHash(onStoreChange: () => void): () => void {
  window.addEventListener("hashchange", onStoreChange);
  return () => window.removeEventListener("hashchange", onStoreChange);
}

/**
 * Start here, with `#email=` copied from this page's hash after hydration.
 * The server render has no hash: fragments are not sent with the request.
 */
export function BetaStartLink({ className }: { className?: string }) {
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => "");
  const href = onboardingStartHrefFromHash(hash);

  return (
    <Link href={href} className={cn(startHereClass, className)}>
      {BETA_START_COPY.startLabel}
    </Link>
  );
}
