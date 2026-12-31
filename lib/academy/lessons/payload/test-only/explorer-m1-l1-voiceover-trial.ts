import type { LessonPayload, PayloadScreenRow } from "@/lib/academy/lessons/payload/types";
import liveLesson from "@/lib/academy/lessons/payload/test-only/explorer-m1-l1-live.json";

/**
 * Test-only Explorer Module 1 Lesson 1 voiceover trial.
 * Preview and local development only. Production, nga-beta, and the live
 * payload stay unchanged. Clips are committed under /public for this branch.
 */
export const EXPLORER_M1_L1_VOICEOVER_TRIAL_MEDIA_BASE =
  "https://ugsvzfbviukmpclvsdct.supabase.co/storage/v1/object/public/academy-media";

const TRIAL_CLIPS: Record<string, { file: string; durationMs: number }> = {
  "1": { file: "explorer-m1-l1-s1-dd935bd4.mp3", durationMs: 9091 },
  "2": { file: "explorer-m1-l1-s2-899cdac6.mp3", durationMs: 3579 },
  "3": { file: "explorer-m1-l1-s3-9c2aae39.mp3", durationMs: 5904 },
  "4": { file: "explorer-m1-l1-s4-dbe19dae.mp3", durationMs: 3866 },
  "5": { file: "explorer-m1-l1-s5-02c13968.mp3", durationMs: 6766 },
  "6": { file: "explorer-m1-l1-s6-57f6def3.mp3", durationMs: 3579 },
  "7": { file: "explorer-m1-l1-s7-3db5ee3f.mp3", durationMs: 6191 },
};

const INTERACTION_GAME_TYPES = new Set([
  "binary-choice",
  "multiple-choice",
  "spotlight-rounds",
  "rank-order",
  "word-drop",
  "bucket-sort",
  "drag-to-target",
  "true-false",
  "savings-goal",
  "tap-reveal",
  "link-match",
  "hold-to-fill",
  "allocation-slider",
  "budget-select",
]);

export function academyInteractionVoiceoverTrialEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.VERCEL_ENV === "production" || env.NEXT_PUBLIC_VERCEL_ENV === "production") {
    return false;
  }
  const vercel = env.NEXT_PUBLIC_VERCEL_ENV ?? env.VERCEL_ENV;
  if (vercel === "preview") return true;
  return env.NODE_ENV === "development";
}

function withAudioLines(settings: string, src: string, durationMs: number): string {
  if (/(?:^|\n)AUDIO:/.test(settings)) return settings;
  const lines = [`AUDIO: ${src}`, `AUDIO_MS: ${durationMs}`];
  return settings.trim() ? `${settings.trim()}\n${lines.join("\n")}` : lines.join("\n");
}

function attachTrialAudio(screen: PayloadScreenRow): PayloadScreenRow {
  const clip = TRIAL_CLIPS[screen.screenLabel];
  if (!clip || !INTERACTION_GAME_TYPES.has(screen.gameType)) return screen;
  const src = `/academy-audio/test-only/explorer-m1-l1/${clip.file}`;
  return {
    ...screen,
    settings: {
      explorer: withAudioLines(screen.settings.explorer, src, clip.durationMs),
      pathfinder: withAudioLines(screen.settings.pathfinder, src, clip.durationMs),
      maverick: withAudioLines(screen.settings.maverick, src, clip.durationMs),
    },
  };
}

/** Live Explorer M1 L1 copy with AUDIO lines on the seven game screens. */
export function explorerM1L1VoiceoverTrialPayload(): LessonPayload {
  const lesson = liveLesson as LessonPayload;
  return {
    ...lesson,
    screens: lesson.screens.map(attachTrialAudio),
  };
}

export function explorerPayloadForVoiceoverTrial(
  lessonNumber: number,
  explorer: LessonPayload,
  env: Record<string, string | undefined> = process.env,
): LessonPayload {
  if (!academyInteractionVoiceoverTrialEnabled(env)) return explorer;
  if (lessonNumber !== 1) return explorer;
  return explorerM1L1VoiceoverTrialPayload();
}
