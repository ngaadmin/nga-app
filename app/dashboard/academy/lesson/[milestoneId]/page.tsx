import type { Metadata } from "next";
import { connection } from "next/server";
import { AcademyLessonPlayer } from "@/components/academy/lesson/academy-lesson-player";
import { loadExplorerM1Payload } from "@/lib/academy/lessons/payload/explorer-m1/load-explorer-m1-payload";
import { loadBundledLessonPayload } from "@/lib/academy/lessons/payload/load-lesson-payload";
import { academyLessonMustUseDatabase } from "@/lib/academy/lessons/payload/master/master-flag";
import {
  academyInteractionVoiceoverTrialEnabled,
  EXPLORER_M1_L1_VOICEOVER_TRIAL_MEDIA_BASE,
  explorerPayloadForVoiceoverTrial,
} from "@/lib/academy/lessons/payload/test-only/explorer-m1-l1-voiceover-trial";
import { academyLessonLog, loadMasterLessonTrio } from "@/lib/academy/lessons/payload/master/fetch-published";
import { LessonUnavailable } from "@/components/academy/lesson/lesson-unavailable";
import { assertLessonPayloadAssets } from "@/lib/academy/lessons/payload/validate-lesson-assets";
import {
  bundledPayloadMilestone,
  hasShippedLesson,
  listPlayableLessonMilestoneIds,
} from "@/lib/academy/lessons/lesson-availability";
import {
  lessonNumberForMilestoneId,
  levelGroupForMilestoneId,
} from "@/lib/dashboard/academy-state";
import { isAcademyMilestoneBeyondTestingCutoff } from "@/lib/dashboard/academy-testing-cutoff";
import { DASHBOARD_ACADEMY_PATH } from "@/lib/onboarding/guest-session";
import { allowsDirectLessonOpen } from "@/lib/dev/academy-dev-tools";
import { notFound, redirect } from "next/navigation";

type AcademyLessonPageProps = {
  params: Promise<{ milestoneId: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = {
  title: "Academy Lesson",
};

export function generateStaticParams() {
  return listPlayableLessonMilestoneIds().map((milestoneId) => ({
    milestoneId: String(milestoneId),
  }));
}

export default async function AcademyLessonPage({
  params,
  searchParams,
}: AcademyLessonPageProps) {
  const { milestoneId } = await params;
  const parsedId = Number.parseInt(milestoneId, 10);
  const directOpen = allowsDirectLessonOpen();

  if (!Number.isFinite(parsedId) || parsedId < 1) {
    notFound();
  }

  if (isAcademyMilestoneBeyondTestingCutoff(parsedId)) {
    redirect(DASHBOARD_ACADEMY_PATH);
  }

  if (!hasShippedLesson(parsedId) && !directOpen) {
    notFound();
  }

  const bundled = bundledPayloadMilestone(parsedId);
  // Database-led modules (ACADEMY_DB_LESSON_MODULES) always take this path in
  // production, even when the master-payload flag is unset or "0". A failed
  // read shows LessonUnavailable. Do not fall through to the bundled sheets.
  if (bundled && academyLessonMustUseDatabase(bundled.moduleNumber)) {
    await connection();
    const query = (await searchParams) ?? {};
    const draft = typeof query.draft === "string" ? query.draft : undefined;
    const loaded = await loadMasterLessonTrio(bundled.moduleNumber, bundled.lessonNumber, { draft });
    if (!loaded.ok) {
      return <LessonUnavailable milestoneId={parsedId} />;
    }
    const { trio } = loaded;
    const explorerPayload = explorerPayloadForVoiceoverTrial(
      bundled.lessonNumber,
      trio.explorer,
    );
    try {
      // GO targets and screen shapes only. Pictures were checked at publish.
      for (const lesson of [trio.pathfinder, explorerPayload, trio.maverick]) {
        assertLessonPayloadAssets(lesson, parsedId, { pictures: "bucket" });
      }
    } catch (error) {
      academyLessonLog("academy_lesson_error_screen", {
        moduleNumber: bundled.moduleNumber,
        lessonNumber: bundled.lessonNumber,
        versionId: loaded.versionId,
        reason: error instanceof Error ? error.message.slice(0, 300) : "invalid lesson",
      });
      return <LessonUnavailable milestoneId={parsedId} />;
    }
    return (
      <div
        className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col bg-white"
        data-lesson-source={loaded.source}
        data-lesson-version={loaded.versionId}
        data-voiceover-trial={
          academyInteractionVoiceoverTrialEnabled() && bundled.lessonNumber === 1
            ? "explorer-m1-l1"
            : undefined
        }
      >
        <AcademyLessonPlayer
          milestoneId={parsedId}
          payload={trio.pathfinder}
          explorerPayload={explorerPayload}
          maverickPayload={trio.maverick}
          mediaBase={loaded.mediaBase}
        />
      </div>
    );
  }

  // Local and other non-production deploys. Production does not reach this
  // for a module in ACADEMY_DB_LESSON_MODULES.
  const payload = bundled
    ? loadBundledLessonPayload(bundled.moduleNumber, bundled.lessonNumber)
    : directOpen
      ? loadUnshippedLessonPayload(parsedId)
      : undefined;

  if (payload) {
    assertLessonPayloadAssets(payload, parsedId);
  }

  const loadedExplorerPayload =
    bundled?.moduleNumber === 1
      ? loadExplorerM1Payload(bundled.lessonNumber)
      : undefined;
  const explorerPayload =
    bundled?.moduleNumber === 1 && loadedExplorerPayload
      ? explorerPayloadForVoiceoverTrial(bundled.lessonNumber, loadedExplorerPayload)
      : loadedExplorerPayload;
  const trialMediaBase =
    academyInteractionVoiceoverTrialEnabled() && bundled?.lessonNumber === 1
      ? EXPLORER_M1_L1_VOICEOVER_TRIAL_MEDIA_BASE
      : undefined;

  if (!hasShippedLesson(parsedId) && !payload) {
    notFound();
  }

  return (
    <div
      className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col bg-white"
      data-voiceover-trial={trialMediaBase ? "explorer-m1-l1" : undefined}
    >
      <AcademyLessonPlayer
        milestoneId={parsedId}
        payload={payload}
        explorerPayload={explorerPayload}
        mediaBase={trialMediaBase}
      />
    </div>
  );
}

/** Sheet lesson for a milestone that has no hard-coded file. Missing rows 404. */
function loadUnshippedLessonPayload(milestoneId: number) {
  try {
    return loadBundledLessonPayload(
      levelGroupForMilestoneId(milestoneId),
      lessonNumberForMilestoneId(milestoneId),
    );
  } catch (error) {
    if (
      error instanceof Error &&
      /No (lesson details|screens) for module/.test(error.message)
    ) {
      return undefined;
    }
    throw error;
  }
}
