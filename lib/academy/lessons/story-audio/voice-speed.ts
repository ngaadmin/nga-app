/** Learner voiceover speeds. 1x is the default. */
export const STORY_VOICE_SPEEDS = [1, 1.25, 0.75] as const;

export type StoryVoiceSpeed = (typeof STORY_VOICE_SPEEDS)[number];

export const STORY_VOICE_SPEED_KEY = "nga_story_voice_speed";

export const DEFAULT_STORY_VOICE_SPEED: StoryVoiceSpeed = 1;

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isStoryVoiceSpeed(value: number): value is StoryVoiceSpeed {
  return (STORY_VOICE_SPEEDS as readonly number[]).includes(value);
}

export function storyVoiceSpeedLabel(speed: StoryVoiceSpeed): string {
  return `${speed}x`;
}

export function nextStoryVoiceSpeed(speed: StoryVoiceSpeed): StoryVoiceSpeed {
  const index = STORY_VOICE_SPEEDS.indexOf(speed);
  return STORY_VOICE_SPEEDS[(index + 1) % STORY_VOICE_SPEEDS.length] ?? DEFAULT_STORY_VOICE_SPEED;
}

export function readStoryVoiceSpeed(): StoryVoiceSpeed {
  const bin = storage();
  if (!bin) return DEFAULT_STORY_VOICE_SPEED;
  try {
    const raw = Number(bin.getItem(STORY_VOICE_SPEED_KEY));
    return isStoryVoiceSpeed(raw) ? raw : DEFAULT_STORY_VOICE_SPEED;
  } catch {
    return DEFAULT_STORY_VOICE_SPEED;
  }
}

export function writeStoryVoiceSpeed(speed: StoryVoiceSpeed): void {
  const bin = storage();
  if (!bin) return;
  try {
    bin.setItem(STORY_VOICE_SPEED_KEY, String(speed));
  } catch {
    // A private window can refuse storage. The speed still applies for this visit.
  }
}

/** Wall-clock length of a clip at the chosen speed. AUDIO_MS is the 1x length. */
export function storyClipDurationAtSpeed(durationMs: number, speed: number): number {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return 0;
  if (!Number.isFinite(speed) || speed <= 0) return durationMs;
  return durationMs / speed;
}
