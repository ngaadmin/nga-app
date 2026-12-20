"use client";

import Link from "next/link";
import { copyMatrix } from "@/constants/copyMatrix";
import { GUEST_SAVE_SIGN_UP_HREF } from "@/lib/onboarding/guest-save-prompt";

/** Launchpad question aqua from components/launchpad/venture/screens/screen-ui.tsx. */
const launchpadAquaClass = "text-[#0CC1E0]";

export function GuestSettingsCallout() {
  const copy = copyMatrix.dashboard.settings.guestCallout;

  return (
    <div>
      <h2 className={`font-heading text-base font-bold ${launchpadAquaClass}`}>
        {copy.heading}
      </h2>
      <p className={`mt-0.5 font-sans text-sm font-medium leading-snug ${launchpadAquaClass}`}>
        {copy.body}{" "}
        <Link
          href={GUEST_SAVE_SIGN_UP_HREF}
          className="font-semibold underline underline-offset-2"
        >
          {copy.signUpNow}
        </Link>
      </p>
    </div>
  );
}
