// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LessonWordDropGame,
  type LessonWordDropGameHandle,
} from "@/components/academy/lesson/lesson-word-drop-game";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

beforeEach(() => {
  const overlay = document.createElement("div");
  overlay.id = "overlay-root";
  document.body.appendChild(overlay);
});

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

const blanks = [
  { options: ["Spent", "Saved", "Hidden"], correctOption: "Spent" },
  { options: ["Spent", "Saved", "Hidden"], correctOption: "Saved" },
];

function renderGame(prompt = "Cash must be [blank] or [blank].") {
  const ref = createRef<LessonWordDropGameHandle>();
  const onAttemptReady = vi.fn();
  const onIncomplete = vi.fn();
  render(
    <LessonWordDropGame
      ref={ref}
      prompt={prompt}
      blanks={prompt.split("[blank]").length === 2 ? [blanks[0]!] : blanks}
      orderKey="test-word-drop"
      onAttemptReady={onAttemptReady}
      onIncomplete={onIncomplete}
    />,
  );
  const slots = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-word-drop-slot]"),
  );
  slots.forEach((slot, index) => {
    const box = rect(40 + index * 170, 200, 140, 44);
    slot.getBoundingClientRect = () => box;
    slot.getClientRects = () => [box] as unknown as DOMRectList;
  });
  const bank = document.getElementById("word-drop-bank")!;
  bank.getBoundingClientRect = () => rect(0, 640, 390, 120);
  Array.from(bank.querySelectorAll("button")).forEach((button, index) => {
    button.getBoundingClientRect = () => rect(20 + index * 120, 680, 100, 44);
  });
  return { ref, onAttemptReady, onIncomplete, slots, bank };
}

function bankButton(label: string) {
  return screen.getByRole("button", { name: label });
}

function slotWord(index: number) {
  return document.querySelector(`[data-word-drop-slot='${index}']`)?.textContent?.trim() ?? "";
}

function inBank(label: string) {
  const bank = document.getElementById("word-drop-bank")!;
  return Array.from(bank.querySelectorAll("button")).some(
    (button) => button.getAttribute("aria-label") === label,
  );
}

function pointer(node: Element, type: string, x: number, y: number) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
  });
  Object.defineProperty(event, "pointerId", { value: 1 });
  Object.defineProperty(event, "pointerType", { value: "touch" });
  act(() => {
    node.dispatchEvent(event);
  });
}

function tap(node: Element, x = 50, y = 700) {
  pointer(node, "pointerdown", x, y);
  pointer(node, "pointerup", x + 2, y + 1);
}

function drag(node: Element, from: [number, number], to: [number, number]) {
  pointer(node, "pointerdown", from[0], from[1]);
  pointer(node, "pointermove", from[0] + 20, from[1] - 20);
  pointer(node, "pointermove", to[0], to[1]);
  pointer(node, "pointerup", to[0], to[1]);
}

describe("LessonWordDropGame tap to place", () => {
  it("places a tapped bank word into the first empty blank, then the next tap fills the next blank", () => {
    const { onAttemptReady } = renderGame();
    tap(bankButton("Saved"));
    expect(slotWord(0)).toBe("Saved");
    expect(slotWord(1)).toBe("");
    expect(inBank("Saved")).toBe(false);

    tap(bankButton("Hidden"));
    expect(slotWord(0)).toBe("Saved");
    expect(slotWord(1)).toBe("Hidden");
    expect(onAttemptReady).toHaveBeenCalled();
  });

  it("fills the first gap left open when an earlier blank was emptied", () => {
    renderGame();
    tap(bankButton("Saved"));
    tap(bankButton("Hidden"));
    tap(document.querySelector("[data-word-drop-slot='0']")!);
    expect(slotWord(0)).toBe("");
    tap(bankButton("Spent"));
    expect(slotWord(0)).toBe("Spent");
    expect(slotWord(1)).toBe("Hidden");
  });

  it("does nothing when a bank word is tapped and every blank is full", () => {
    renderGame();
    tap(bankButton("Saved"));
    tap(bankButton("Hidden"));
    tap(bankButton("Spent"));
    expect(slotWord(0)).toBe("Saved");
    expect(slotWord(1)).toBe("Hidden");
    expect(inBank("Spent")).toBe(true);
  });

  it("returns a tapped placed word to its original spot in the bank", () => {
    renderGame();
    tap(bankButton("Saved"));
    expect(inBank("Saved")).toBe(false);
    tap(document.querySelector("[data-word-drop-slot='0']")!, 100, 220);
    expect(slotWord(0)).toBe("");
    expect(inBank("Saved")).toBe(true);
    // The returned word is not left selected, so the next tap places it again.
    tap(bankButton("Hidden"));
    expect(slotWord(0)).toBe("Hidden");
  });

  it("returns a placed word to the bank when it is dragged back down", () => {
    renderGame();
    tap(bankButton("Saved"));
    const placed = document.querySelector("[data-word-drop-slot='0']")!;
    drag(placed, [100, 220], [120, 700]);
    expect(slotWord(0)).toBe("");
    expect(inBank("Saved")).toBe(true);
  });

  it("still places a bank word dragged straight onto a chosen blank", () => {
    renderGame();
    drag(bankButton("Hidden"), [60, 700], [280, 220]);

    expect(slotWord(0)).toBe("");
    expect(slotWord(1)).toBe("Hidden");
    expect(inBank("Hidden")).toBe(false);
  });

  it("still moves a placed word dragged onto another blank", () => {
    renderGame();
    tap(bankButton("Saved"));
    drag(document.querySelector("[data-word-drop-slot='0']")!, [100, 220], [280, 220]);
    expect(slotWord(0)).toBe("");
    expect(slotWord(1)).toBe("Saved");
  });

  it("leaves a bank word in the bank when it is dragged and dropped on nothing", () => {
    renderGame();
    drag(bankButton("Saved"), [60, 700], [380, 450]);
    expect(slotWord(0)).toBe("");
    expect(slotWord(1)).toBe("");
    expect(inBank("Saved")).toBe(true);
  });

  it("places a bank word with Enter or Space from the keyboard", () => {
    renderGame();
    act(() => {
      fireEvent.keyDown(bankButton("Spent"), { key: "Enter" });
    });
    expect(slotWord(0)).toBe("Spent");
    act(() => {
      fireEvent.keyDown(bankButton("Saved"), { key: " " });
    });
    expect(slotWord(1)).toBe("Saved");
    act(() => {
      fireEvent.keyDown(document.querySelector("[data-word-drop-slot='1']")!, { key: "Enter" });
    });
    expect(slotWord(1)).toBe("");
    expect(inBank("Saved")).toBe(true);
  });

  it("flies the tapped word from the bank into the blank, then back to the bank", async () => {
    vi.useFakeTimers();
    const animate = vi.fn(() => ({ onfinish: null, cancel: vi.fn() }));
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      writable: true,
      value: animate,
    });
    renderGame();
    const originalRect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.hasAttribute("data-word-drop-slot-chip")) return rect(60, 204, 100, 40);
      if (this.hasAttribute("data-word-drop-bank-item")) return rect(140, 680, 100, 44);
      return originalRect.call(this);
    };

    pointer(bankButton("Saved"), "pointerdown", 50, 700);
    pointer(bankButton("Saved"), "pointerup", 50, 700);
    await act(async () => {
      await Promise.resolve();
    });
    expect(slotWord(0)).toBe("Saved");
    expect(animate).toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(document.querySelector("[data-word-drop-flight]")).toBeNull();

    animate.mockClear();
    pointer(document.querySelector("[data-word-drop-slot='0']")!, "pointerdown", 100, 220);
    pointer(document.querySelector("[data-word-drop-slot='0']")!, "pointerup", 100, 220);
    await act(async () => {
      await Promise.resolve();
    });
    expect(inBank("Saved")).toBe(true);
    expect(animate).toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(document.querySelector("[data-word-drop-flight]")).toBeNull();
    HTMLElement.prototype.getBoundingClientRect = originalRect;
  });

  it("skips the flight animation when the learner prefers reduced motion", async () => {
    const animate = vi.fn(() => ({ onfinish: null, cancel: vi.fn() }));
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      writable: true,
      value: animate,
    });
    window.matchMedia = ((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    renderGame();
    tap(bankButton("Saved"));
    await act(async () => {
      await Promise.resolve();
    });
    expect(slotWord(0)).toBe("Saved");
    expect(animate).not.toHaveBeenCalled();
    expect(document.querySelector("[data-word-drop-flight]")).toBeNull();
  });

  it("keeps correctness judged on submit", () => {
    const { ref } = renderGame("Cash must be [blank] right away!");
    tap(bankButton("Saved"));
    expect(ref.current?.evaluate()).toBe(false);
    tap(document.querySelector("[data-word-drop-slot='0']")!, 100, 220);
    tap(bankButton("Spent"));
    expect(ref.current?.evaluate()).toBe(true);
  });
});
