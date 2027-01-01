// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const audio = {
  playbackRate: 1,
  preservesPitch: false,
};

vi.mock("@/lib/academy/lessons/story-audio/playback", () => ({
  installStoryAudioFallback: vi.fn(() => () => {}),
  playStoryClipFromGesture: vi.fn(),
  playStoryClipOnMount: vi.fn(),
  playStoryClipOnScreen: vi.fn(),
  stopStoryAudio: vi.fn(),
  storyAudioElement: vi.fn(() => audio),
  setStoryVoiceSpeed: (speed: number) => {
    window.localStorage.setItem("nga_story_voice_speed", String(speed));
    audio.playbackRate = speed;
    audio.preservesPitch = true;
  },
}));

import { fireEvent } from "@testing-library/react";
import { StoryAudioPlayer } from "@/components/academy/lesson/story-audio-player";
import { STORY_VOICE_SPEED_KEY } from "@/lib/academy/lessons/story-audio/voice-speed";

beforeEach(() => {
  window.localStorage.clear();
  audio.playbackRate = 1;
  audio.preservesPitch = false;
  Object.defineProperty(HTMLMediaElement.prototype, "pause", {
    configurable: true,
    value: () => {},
  });
  Object.defineProperty(HTMLMediaElement.prototype, "load", {
    configurable: true,
    value: () => {},
  });
  Object.defineProperty(HTMLMediaElement.prototype, "play", {
    configurable: true,
    value: async () => {},
  });
});

afterEach(() => {
  cleanup();
});

describe("StoryAudioPlayer", () => {
  it("renders Replay when a clip is present", () => {
    render(
      <StoryAudioPlayer clip={{ src: "/academy-audio/test-only/clip.mp3", durationMs: 3600 }} />,
    );
    expect(screen.getByRole("button", { name: "Replay" })).toBeTruthy();
    expect(screen.getByText("0:04")).toBeTruthy();
  });

  it("renders nothing when the clip is absent", () => {
    const { container } = render(<StoryAudioPlayer />);
    expect(screen.queryByRole("button", { name: "Replay" })).toBeNull();
    expect(container.querySelector("button")).toBeNull();
  });

  it("cycles speed, saves it, and applies playbackRate to the playing clip", () => {
    render(
      <StoryAudioPlayer clip={{ src: "/academy-audio/test-only/clip.mp3", durationMs: 10000 }} />,
    );
    const speed = screen.getByRole("button", { name: "Voice speed, 1x" });
    fireEvent.click(speed);
    expect(screen.getByRole("button", { name: "Voice speed, 1.25x" })).toBeTruthy();
    expect(window.localStorage.getItem(STORY_VOICE_SPEED_KEY)).toBe("1.25");
    expect(audio.playbackRate).toBe(1.25);
    expect(audio.preservesPitch).toBe(true);
    expect(screen.getByText("0:08")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voice speed, 1.25x" }));
    expect(screen.getByRole("button", { name: "Voice speed, 0.75x" })).toBeTruthy();
    expect(audio.playbackRate).toBe(0.75);
  });
});
