
// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TypicalWeekPage } from "@/components/launchpad/venture/handbook/planning-sheets";
import { LaunchpadAnswersProvider } from "@/components/launchpad/venture/identity/answers-context";
import { SurfaceCopyProvider } from "@/components/launchpad/venture/surface-copy";
import { selectionAnswer, type JobsAnswer, type LaunchpadAnswers } from "@/lib/launchpad/content/answers";
import { JOBS_COVER_ANSWER_KEY } from "@/lib/launchpad/content/pricing/screens";
import { kitSeedPayload } from "@/lib/launchpad/kits/kit-seed";
import type { LaunchpadSurfaceCopy } from "@/lib/launchpad/content/surface-copy";

afterEach(cleanup);

const jewelry = kitSeedPayload("handmade-jewelry")!;
const lawn = kitSeedPayload("lawn-mowing")!;

function show(payload: typeof jewelry, answers: LaunchpadAnswers) {
  render(
    <SurfaceCopyProvider value={payload.surface as unknown as LaunchpadSurfaceCopy}>
      <LaunchpadAnswersProvider value={{ iconVentureId: payload.ventureId, answers, setAnswer: () => {}, floors: payload.floors }}>
        <TypicalWeekPage />
      </LaunchpadAnswersProvider>
    </SurfaceCopyProvider>,
  );
  return (document.body.textContent ?? "").replace(/\s+/g, " ");
}

const week = (rows: [string, number, number][]): JobsAnswer => ({
  kind: "jobs",
  version: 1,
  mode: "multi",
  startupTotal: 216,
  weeksNeeded: 4,
  weeklyKeep: 0,
  typicalWeek: rows.map(([serviceId, jobsPerWeek, keptPerJob]) => ({ serviceId, jobsPerWeek, keptPerJob, subtotal: jobsPerWeek * keptPerJob })),
});

describe("Page 8 typical week wording (TEST COPY)", () => {
  it("product payload says Sales and lists items with singular and plural names", () => {
    const text = show(jewelry, {
      "l1-offer": selectionAnswer(["earrings", "necklace-with-pendant", "rings", "keychains-bag-charms"]),
      [JOBS_COVER_ANSWER_KEY]: week([["rings", 7, 3.15], ["keychains-bag-charms", 6, 2.15], ["earrings", 1, 2.55], ["necklace-with-pendant", 5, 2.6]]),
    });
    expect(text).toContain("Sales to cover my costs");
    expect(text).toContain("In a typical week, I'll sell 7 rings, 6 keychains and bag charms, 1 earring and 5 necklaces with pendants.");
    expect(text).not.toContain("jobs");
  });

  it("drops stale item ids the kit no longer offers", () => {
    const text = show(jewelry, {
      "l1-offer": selectionAnswer(["earrings", "necklace-with-pendant"]),
      [JOBS_COVER_ANSWER_KEY]: week([["earrings", 3, 13.9], ["necklace-with-pendant", 1, 23.25], ["custom-made-pieces", 2, 5]]),
    });
    expect(text).not.toContain("custom-made-pieces");
    expect(text).toContain("In a typical week, I'll sell 3 earrings and 1 necklace with pendant.");
  });

  it("service payload keeps Jobs wording", () => {
    const text = show(lawn, {
      "l1-offer": selectionAnswer(["lawn-mowing", "yard-tidy-up"]),
      [JOBS_COVER_ANSWER_KEY]: week([["lawn-mowing", 3, 14.6], ["yard-tidy-up", 1, 20]]),
    });
    expect(text).toContain("Jobs to cover my costs");
    expect(text).toContain("In a typical week, I'll do 3 Lawn mowing jobs and 1 Yard tidy-up job.");
    expect(JSON.stringify(lawn.surface)).not.toContain("itemForms");
  });
});
