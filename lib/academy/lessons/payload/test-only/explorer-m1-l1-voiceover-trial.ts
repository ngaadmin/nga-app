import type { LessonPayload, PayloadScreenRow } from "@/lib/academy/lessons/payload/types";
import liveLesson from "@/lib/academy/lessons/payload/test-only/explorer-m1-l1-live.json";

/**
 * Test-only Explorer Module 1 Lesson 1 voiceover trial.
 * Preview and local development only. Production, nga-beta, and the live
 * payload stay unchanged. Clips are committed under /public for this branch.
 */
export const EXPLORER_M1_L1_VOICEOVER_TRIAL_MEDIA_BASE =
  "https://ugsvzfbviukmpclvsdct.supabase.co/storage/v1/object/public/academy-media";

const V3_CLIP_BASE = "/academy-audio/test-only/explorer-m1-l1-v3";

/** Re-recorded Lesson 1 clips. Earlier trial files stay in the repo, unreferenced. */
const TRIAL_CLIPS: Record<string, { file: string; durationMs: number }> = {
  "1": { file: "explorer-m1-l1-s1-dd935bd4-v3.mp3", durationMs: 10527 },
  "2": {
    file: "https://gullnudronyguhkwppta.supabase.co/storage/v1/object/public/academy-media/audio/m1-v4/explorer/m1-l1-s2-drag-v4.mp3",
    durationMs: 5669,
  },
  "3": { file: "explorer-m1-l1-s3-9c2aae39-v3.mp3", durationMs: 7758 },
  "4": { file: "explorer-m1-l1-s4-dbe19dae-v3.mp3", durationMs: 5303 },
  "5": { file: "explorer-m1-l1-s5-02c13968-v3.mp3", durationMs: 8438 },
  "6": { file: "explorer-m1-l1-s6-57f6def3-v3.mp3", durationMs: 5303 },
  "7": { file: "explorer-m1-l1-s7-3db5ee3f-v3.mp3", durationMs: 8438 },
  "explorer-m1-l1-beat1": { file: "explorer-m1-l1-beat1-a061808e-v3.mp3", durationMs: 38426 },
  "explorer-m1-l1-beat2": { file: "explorer-m1-l1-beat2-b75e7382-v3.mp3", durationMs: 33202 },
  "explorer-m1-l1-beat3": { file: "explorer-m1-l1-beat3-2fb07dfe-v3.mp3", durationMs: 30406 },
  "explorer-m1-intro-beat1": { file: "explorer-m1-intro-beat1-bd367ea1-v3.mp3", durationMs: 26227 },
  "explorer-m1-intro-beat2": { file: "explorer-m1-intro-beat2-48160a60-v3.mp3", durationMs: 19958 },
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
  const src = clip.file.startsWith("https://")
    ? clip.file
    : `${V3_CLIP_BASE}/${clip.file}`;
  return {
    ...screen,
    settings: {
      explorer: withAudioLines(screen.settings.explorer, src, clip.durationMs),
      pathfinder: withAudioLines(screen.settings.pathfinder, src, clip.durationMs),
      maverick: withAudioLines(screen.settings.maverick, src, clip.durationMs),
    },
  };
}

/** Live Explorer M1 L1 copy with the re-recorded clips on the intro, lesson beats, and seven games. */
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
  // Keep the lesson the preview just loaded, including TEST icon wiring.
  // Only the re-recorded clips are overlaid.
  if (!Array.isArray(explorer.screens)) return explorer;
  return {
    ...explorer,
    screens: explorer.screens.map(attachTrialAudio),
  };
}
