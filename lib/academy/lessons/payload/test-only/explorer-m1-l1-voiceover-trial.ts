import type { LessonPayload, PayloadScreenRow } from "@/lib/academy/lessons/payload/types";
import liveLesson from "@/lib/academy/lessons/payload/test-only/explorer-m1-l1-live.json";

/**
 * Test-only Explorer Module 1 Lesson 1 voiceover trial.
 * Preview and local development only. Production, nga-beta, and the live
 * payload stay unchanged. Clips are committed under /public for this branch.
 */
export const EXPLORER_M1_L1_VOICEOVER_TRIAL_MEDIA_BASE =
  "https://ugsvzfbviukmpclvsdct.supabase.co/storage/v1/object/public/academy-media";

const SLOW_CLIP_BASE = "/academy-audio/test-only/explorer-m1-l1-slow";

/** Slowed Lesson 1 clips, including the two module intro beats. */
const TRIAL_CLIPS: Record<string, { file: string; durationMs: number }> = {
  "1": { file: "explorer-m1-l1-s1-dd935bd4-slow2.mp3", durationMs: 13009 },
  "2": { file: "explorer-m1-l1-s2-899cdac6-slow1.mp3", durationMs: 7210 },
  "3": { file: "explorer-m1-l1-s3-9c2aae39-slow1.mp3", durationMs: 9220 },
  "4": { file: "explorer-m1-l1-s4-dbe19dae-slow1.mp3", durationMs: 7310 },
  "5": { file: "explorer-m1-l1-s5-02c13968-slow1.mp3", durationMs: 11730 },
  "6": { file: "explorer-m1-l1-s6-57f6def3-slow1.mp3", durationMs: 6320 },
  "7": { file: "explorer-m1-l1-s7-3db5ee3f-slow1.mp3", durationMs: 11390 },
  "explorer-m1-l1-beat1": { file: "explorer-m1-l1-beat1-a061808e-slow1.mp3", durationMs: 44800 },
  "explorer-m1-l1-beat2": { file: "explorer-m1-l1-beat2-b75e7382-slow1.mp3", durationMs: 43780 },
  "explorer-m1-l1-beat3": { file: "explorer-m1-l1-beat3-2fb07dfe-slow1.mp3", durationMs: 36730 },
  "explorer-m1-intro-beat1": { file: "explorer-m1-intro-beat1-bd367ea1-slow1.mp3", durationMs: 33306 },
  "explorer-m1-intro-beat2": { file: "explorer-m1-intro-beat2-48160a60-slow1.mp3", durationMs: 26488 },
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
  const lines = settings
    .split(/\r?\n/)
    .filter((line) => !/^(?:AUDIO|AUDIO_MS):/.test(line.trim()));
  const kept = lines.join("\n").trim();
  const audio = [`AUDIO: ${src}`, `AUDIO_MS: ${durationMs}`];
  return kept ? `${kept}\n${audio.join("\n")}` : audio.join("\n");
}

function attachTrialAudio(screen: PayloadScreenRow): PayloadScreenRow {
  const clip = TRIAL_CLIPS[screen.screenLabel];
  const lessonBeat = screen.gameType === "scenario-beat" && Boolean(clip);
  if (!clip || (!lessonBeat && !INTERACTION_GAME_TYPES.has(screen.gameType))) return screen;
  const src = `${SLOW_CLIP_BASE}/${clip.file}`;
  return {
    ...screen,
    settings: {
      explorer: withAudioLines(screen.settings.explorer, src, clip.durationMs),
      pathfinder: withAudioLines(screen.settings.pathfinder, src, clip.durationMs),
      maverick: withAudioLines(screen.settings.maverick, src, clip.durationMs),
    },
  };
}

/** Live Explorer M1 L1 copy with slowed clips on the intro, lesson beats, and seven games. */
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
