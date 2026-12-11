"use client";

import { useLayoutEffect } from "react";
import { useRouter } from "next/navigation";
import { takeBetaParentEmailPrefill } from "@/lib/onboarding/beta-parent-email";
import { ONBOARDING_START_PATH } from "@/lib/onboarding/guest-session";

/** `/beta/start#email=` keeps the address in this tab and opens guest play. */
export function BetaStartRedirect() {
  const router = useRouter();

  useLayoutEffect(() => {
    takeBetaParentEmailPrefill();
    router.replace(ONBOARDING_START_PATH);
  }, [router]);

  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-16 text-center" aria-busy="true">
      <h1 className="font-heading text-2xl font-extrabold text-nga-primary">Opening the app…</h1>
    </section>
  );
}
