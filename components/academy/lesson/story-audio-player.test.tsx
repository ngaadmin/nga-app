// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/academy/lessons/story-audio/playback", () => ({
  installStoryAudioFallback: vi.fn(() => () => {}),
  playStoryClipFromGesture: vi.fn(),
  playStoryClipOnMount: vi.fn(),
  playStoryClipOnScreen: vi.fn(),
  stopStoryAudio: vi.fn(),
  storyAudioElement: vi.fn(),
}));

import { StoryAudioPlayer } from "@/components/academy/lesson/story-audio-player";

beforeEach(() => {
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
});
