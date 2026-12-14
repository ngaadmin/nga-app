import type { Metadata } from "next";
import { BetaTesterEntryMarker } from "@/components/beta/beta-tester-entry-marker";
import { TesterInstructions } from "@/components/beta/tester-instructions";
import {
  TESTER_PAGE_DESCRIPTION,
  TESTER_PAGE_TITLE,
} from "@/lib/beta/start-copy";

export const metadata: Metadata = {
  title: { absolute: TESTER_PAGE_TITLE },
  description: TESTER_PAGE_DESCRIPTION,
  robots: { index: false, follow: false },
};

export default function BetaStartPage() {
  return (
    <>
      <BetaTesterEntryMarker />
      <TesterInstructions />
    </>
  );
}
