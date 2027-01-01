"use client";

import { useEffect, useState } from "react";
import { storyClipDurationLabel } from "@/lib/academy/lessons/story-audio/next-clip";
import {
  installStoryAudioFallback,
  playStoryClipFromGesture,
  playStoryClipOnMount,
  playStoryClipOnScreen,
  setStoryVoiceSpeed,
  stopStoryAudio,
  storyAudioElement,
} from "@/lib/academy/lessons/story-audio/playback";
import {
  DEFAULT_STORY_VOICE_SPEED,
  nextStoryVoiceSpeed,
  readStoryVoiceSpeed,
  storyClipDurationAtSpeed,
  storyVoiceSpeedLabel,
  type StoryVoiceSpeed,
} from "@/lib/academy/lessons/story-audio/voice-speed";
import { LAYER_CLASS } from "@/lib/ui/layers";
import { cn } from "@/lib/utils/cn";

type StoryAudioPlayerProps = {
  clip?: { src: string; durationMs: number };
  preloadSrc?: string;
  /** The footer is taller when a credit sits above Next. */
  aboveCredit?: boolean;
  /**
   * Launchpad footer row. Academy beats leave this unset and keep the floating pill.
   * The replay marker is only on this row, so Academy replay stays on main's gesture path.
   */
  inline?: boolean;
  /** Call play() as soon as this screen is showing, before a gesture. */
  immediate?: boolean;
  /** Lift the Academy pill so it clears a short-screen word bank. Beats leave this unset. */
  raised?: boolean;
};

function SpeedButton({
  speed,
  onCycle,
  compact,
}: {
  speed: StoryVoiceSpeed;
  onCycle: () => void;
  compact: boolean;
}) {
  const label = storyVoiceSpeedLabel(speed);
  return (
    <button
      type="button"
      data-story-speed=""
      aria-label={`Voice speed, ${label}`}
      onClick={onCycle}
      className={cn(
        "rounded-full bg-[#EEF5FF] font-sans font-semibold text-[#031F82]",
        compact ? "px-2 py-0.5 text-xs" : "px-2 py-0.5 text-[15px] leading-[23px]",
      )}
    >
      {label}
    </button>
  );
}

/**
 * Narration for the lesson. Text stays on the story screen.
 * A beat plays when it opens, after the lesson tap has unlocked sound.
 * Sound on or off is the master switch, not a control on this pill.
 */
export function StoryAudioPlayer({ clip, preloadSrc, aboveCredit = false, inline = false, immediate = false, raised = false }: StoryAudioPlayerProps) {
  const [ready, setReady] = useState(false);
  const [speed, setSpeed] = useState<StoryVoiceSpeed>(DEFAULT_STORY_VOICE_SPEED);

  useEffect(() => {
    storyAudioElement();
    setSpeed(readStoryVoiceSpeed());
    setReady(true);
    const removeFallback = installStoryAudioFallback();
    return () => {
      removeFallback();
      stopStoryAudio();
    };
  }, []);

  useEffect(() => {
    if (immediate) {
      void playStoryClipOnMount(clip?.src);
      return;
    }
    if (!ready) return;
    void playStoryClipOnScreen(clip?.src);
  }, [clip?.src, ready, immediate]);

  const replay = () => {
    if (!clip?.src) return;
    playStoryClipFromGesture(clip.src);
  };

  const cycleSpeed = () => {
    const next = nextStoryVoiceSpeed(speed);
    setSpeed(next);
    setStoryVoiceSpeed(next);
  };

  const lengthLabel = clip
    ? storyClipDurationLabel(storyClipDurationAtSpeed(clip.durationMs, speed))
    : null;

  if (inline) {
    return (
      <>
        {preloadSrc ? <link rel="preload" as="audio" href={preloadSrc} /> : null}
        {clip ? (
          <div data-story-player="" className="relative mb-2 flex items-center justify-center gap-2">
            <div className="flex items-center gap-2 rounded-full bg-white/95 px-3 py-1 shadow-sm ring-1 ring-[#031F82]/10">
              <button
                type="button"
                data-story-replay=""
                onClick={replay}
                className="font-sans text-[16px] font-semibold leading-[23px] text-[#031F82]"
              >
                Replay
              </button>
              {lengthLabel ? (
                <span className="font-sans text-[16px] font-medium leading-[23px] text-[#5A6A99]">{lengthLabel}</span>
              ) : null}
              <SpeedButton speed={speed} onCycle={cycleSpeed} compact={false} />
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <>
      {preloadSrc ? <link rel="preload" as="audio" href={preloadSrc} /> : null}
      {clip ? (
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 flex justify-center px-5",
            aboveCredit ? "bottom-[8rem]" : raised ? "bottom-[9.75rem]" : "bottom-28",
            LAYER_CLASS.chrome,
          )}
        >
          <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-white/95 px-3 py-1 shadow-sm ring-1 ring-[#031F82]/10">
            <button
              type="button"
              onClick={replay}
              className="font-sans text-sm font-semibold text-[#031F82]"
            >
              Replay
            </button>
            {lengthLabel ? (
              <span className="font-sans text-xs font-medium text-[#5A6A99]">{lengthLabel}</span>
            ) : null}
            <SpeedButton speed={speed} onCycle={cycleSpeed} compact />
          </div>
        </div>
      ) : null}
    </>
  );
}
