"use client";

import { useEffect } from "react";
import { rememberBetaTesterEntry } from "@/lib/beta/beta-tester-entry";

/** Remember that this browser arrived through /beta/start. */
export function BetaTesterEntryMarker() {
  useEffect(() => {
    rememberBetaTesterEntry();
  }, []);
  return null;
}
