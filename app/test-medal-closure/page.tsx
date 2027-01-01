import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MedalClosureJump } from "@/components/academy/lesson/dev/medal-closure-jump";
import { medalClosurePreviewEnabled } from "@/lib/academy/lessons/medal-closure/medal-closure-gate";

export const metadata: Metadata = {
  title: "Medal closure jump",
  description: "Preview-only jump to the end of Module 1 Lessons 7, 8, and 9.",
};

/** Preview and local development only. Production and nga-beta return 404. */
export default function MedalClosureJumpPage() {
  if (!medalClosurePreviewEnabled()) notFound();
  return <MedalClosureJump />;
}
