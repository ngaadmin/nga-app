import type { Metadata } from "next";
import { BetaStartRedirect } from "@/components/onboarding/beta-start-redirect";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Start",
  description: "Pick a track and start Lesson 1.",
};

export default function BetaStartPage() {
  return <BetaStartRedirect />;
}
