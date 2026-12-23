"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { usePlaySeed } from "@/components/academy/lesson/hooks/use-play-seed";
import {
  lessonBlankSlotClass,
  lessonBlankSlotFilledClass,
  lessonNarrativeClass,
  lessonSortPoolChipClass,
} from "@/components/academy/lesson/lesson-shared-styles";
import { AnswerEmojiLabel } from "@/components/academy/lesson/answer-emoji";
import { OverlayPortal } from "@/components/ui/overlay-portal";
import { bestDropZone, domRectToDropRect, type DragBounds } from "@/lib/academy/lessons/drop-hit";
import { seededShuffle } from "@/lib/academy/lessons/seeded-shuffle";
import {
  wordBankItems,
  wordDropIsComplete,
  wordDropMatches,
  wordDropPlace,
  wordDropRemove,
  type WordBankItem,
} from "@/lib/academy/lessons/word-drop-placement";
import { cn } from "@/lib/utils/cn";

type WordDropBlank = {
  options: readonly string[];
  correctOption: string;
};

export type LessonWordDropGameHandle = {
  /** True only when every blank matches its correct option. Empty is not correct. */
  evaluate: () => boolean;
};

type LessonWordDropGameProps = {
  prompt: string;
  blanks: readonly WordDropBlank[];
  /** Screen id mixed into the chip shuffle. Blanks stay in sentence order. */
  orderKey: string;
  promptLabel?: string;
  onChoicesChange?: () => void;
  /** Every gap has a word. Correctness is still unknown. */
  onAttemptReady?: () => void;
  onIncomplete?: () => void;
};

const TAP_MOVE_PX = 10;
const FLIGHT_MS = 280;
const FLIGHT_EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";

type FlightBox = { left: number; top: number; width: number; height: number };

type WordFlight = {
  key: number;
  itemId: string;
  from: FlightBox;
  to: FlightBox | null;
};

/** Where the flight should land: the word's bank spot, or the blank that holds it. */
type FlightTarget = { kind: "bank" } | { kind: "blank"; blankIndex: number };

function boxOf(rect: DOMRect | FlightBox): FlightBox {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type PressSession = {
  pointerId: number;
  itemId: string;
  fromBlankIndex: number | null;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  dragging: boolean;
};

type DragState = {
  itemId: string;
  fromBlankIndex: number | null;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

type PressedChip = {
  itemId: string;
  fromBlankIndex: number | null;
};

function splitLeadingPunctuation(part: string): { punctuation: string; rest: string } {
  const match = /^(\s*)([.,!?;:]+)([\s\S]*)$/.exec(part);
  if (!match) return { punctuation: "", rest: part };
  return { punctuation: match[2] ?? "", rest: match[3] ?? "" };
}

function isPointInRect(
  clientX: number,
  clientY: number,
  rect: DOMRect | undefined,
): boolean {
  if (!rect) return false;
  return (
    clientX >= rect.left &&
    clientX <= rect.right &&
    clientY >= rect.top &&
    clientY <= rect.bottom
  );
}

function resolveBlankIndexFromPointer(
  clientX: number,
  clientY: number,
  blankElements: readonly (HTMLElement | null)[],
  drag: DragBounds | null,
): number | null {
  // A blank can break across lines in a wrapped sentence. Use each line box
  // so the empty space beside a wrapped blank never counts as that blank.
  const zones = blankElements.flatMap((blank, index) => {
    if (!blank) return [];
    const lineRects = Array.from(blank.getClientRects()).filter(
      (rect) => rect.width > 0 && rect.height > 0,
    );
    const rects = lineRects.length > 0 ? lineRects : [blank.getBoundingClientRect()];
    return rects.map((rect) => ({ id: index, rect: domRectToDropRect(rect) }));
  });
  return bestDropZone(zones, drag, clientX, clientY);
}

export const LessonWordDropGame = forwardRef<
  LessonWordDropGameHandle,
  LessonWordDropGameProps
>(function LessonWordDropGame(
  { prompt, blanks, orderKey, onChoicesChange, onAttemptReady, onIncomplete },
  ref,
) {
  const parts = useMemo(() => prompt.split("[blank]"), [prompt]);

  const authoredBank = useMemo(() => wordBankItems(blanks), [blanks]);
  const [bankItems, setBankItems] = useState<WordBankItem[]>(authoredBank);
  const longestBankLabel = useMemo(
    () =>
      authoredBank.reduce(
        (longest, item) => (item.label.length > longest.length ? item.label : longest),
        "",
      ),
    [authoredBank],
  );
  const bankSignature = authoredBank.map((item) => item.id).join("\u0001");
  const authoredBankRef = useRef(authoredBank);
  authoredBankRef.current = authoredBank;
  const playSeed = usePlaySeed([orderKey, "words"]);

  useLayoutEffect(() => {
    const items = authoredBankRef.current;
    if (playSeed === null) {
      setBankItems(items);
      return;
    }
    setBankItems(seededShuffle(items, playSeed));
  }, [bankSignature, playSeed]);

  const [choices, setChoices] = useState<string[]>(() =>
    Array.from({ length: blanks.length }, () => ""),
  );
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [pressedChip, setPressedChip] = useState<PressedChip | null>(null);
  const [hoverBlankIndex, setHoverBlankIndex] = useState<number | null>(null);
  const [hoverPool, setHoverPool] = useState(false);
  const [flight, setFlight] = useState<WordFlight | null>(null);
  const flightRef = useRef<WordFlight | null>(null);
  flightRef.current = flight;
  const flightTargetRef = useRef<FlightTarget | null>(null);
  const flightKeyRef = useRef(0);
  const flightNodeRef = useRef<HTMLDivElement | null>(null);

  const choicesRef = useRef(choices);
  choicesRef.current = choices;
  const blanksRef = useRef(blanks);
  blanksRef.current = blanks;
  const onChoicesChangeRef = useRef(onChoicesChange);
  onChoicesChangeRef.current = onChoicesChange;
  const onAttemptReadyRef = useRef(onAttemptReady);
  onAttemptReadyRef.current = onAttemptReady;
  const onIncompleteRef = useRef(onIncomplete);
  onIncompleteRef.current = onIncomplete;
  const pressRef = useRef<PressSession | null>(null);
  const pressStartRectRef = useRef<FlightBox | null>(null);
  // Nothing arms a word any more: taps and keyboard both place into the first
  // empty blank. The armed branches below stay inert unless arming returns.
  const selectedItemIdRef = useRef<string | null>(null);
  const bankItemsRef = useRef(bankItems);
  bankItemsRef.current = bankItems;
  const pendingBankFocusId = useRef<string | null>(null);
  const bankButtonRefs = useRef(new Map<string, HTMLButtonElement>());

  const commitChoices = useCallback((next: string[]) => {
    choicesRef.current = next;
    setChoices(next);
    onChoicesChangeRef.current?.();
    if (wordDropIsComplete(next)) onAttemptReadyRef.current?.();
    else onIncompleteRef.current?.();
  }, []);

  const labelFor = (itemId: string) =>
    bankItemsRef.current.find((item) => item.id === itemId)?.label ?? "";

  const setArmedItem = (itemId: string | null) => {
    selectedItemIdRef.current = itemId;
  };

  const poolRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const blankRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useImperativeHandle(ref, () => ({
    evaluate: () =>
      wordDropMatches(
        choicesRef.current.map((choice) => (choice ? labelFor(choice) : "")),
        blanksRef.current.map((blank) => blank.correctOption),
      ),
  }));

  const placeWordInBlank = useCallback(
    (blankIndex: number, itemId: string, fromBlankIndex: number | null) => {
      commitChoices(
        wordDropPlace(choicesRef.current, blankIndex, itemId, fromBlankIndex),
      );
    },
    [commitChoices],
  );

  const removeWordFromBlank = useCallback(
    (blankIndex: number) => {
      commitChoices(wordDropRemove(choicesRef.current, blankIndex));
    },
    [commitChoices],
  );

  /** A chip that is moving shows only as the flying copy, never twice. */
  const isFlying = (itemId: string) => flight?.itemId === itemId;

  const startFlight = useCallback((itemId: string, from: FlightBox, target: FlightTarget) => {
    if (prefersReducedMotion() || from.width <= 0 || from.height <= 0) {
      flightTargetRef.current = null;
      setFlight(null);
      return;
    }
    flightKeyRef.current += 1;
    flightTargetRef.current = target;
    setFlight({ key: flightKeyRef.current, itemId, from, to: null });
  }, []);

  /** Tap a bank word: it goes into the first empty blank, in sentence order. */
  const placeBankItemInFirstEmptyBlank = useCallback(
    (itemId: string, sourceRect?: DOMRect) => {
      const current = choicesRef.current;
      if (current.includes(itemId)) return;
      const target = current.findIndex((choice) => choice.length === 0);
      if (target === -1) return;
      const from = sourceRect ?? bankButtonRefs.current.get(itemId)?.getBoundingClientRect();
      placeWordInBlank(target, itemId, null);
      setArmedItem(null);
      if (from) startFlight(itemId, boxOf(from), { kind: "blank", blankIndex: target });
    },
    [placeWordInBlank, startFlight],
  );

  const returnWordToBank = useCallback(
    (blankIndex: number, itemId: string, fromRect?: FlightBox) => {
      const slot = blankRefs.current[blankIndex];
      const from = fromRect ?? (slot ? boxOf(slot.getBoundingClientRect()) : undefined);
      pendingBankFocusId.current = itemId;
      removeWordFromBlank(blankIndex);
      setArmedItem(null);
      if (from) startFlight(itemId, from, { kind: "bank" });
    },
    [removeWordFromBlank, startFlight],
  );

  const endDrag = useCallback(() => {
    setDragState(null);
    setPressedChip(null);
    setHoverBlankIndex(null);
    setHoverPool(false);
  }, []);

  const dragBounds = (press: PressSession, clientX: number, clientY: number): DragBounds => ({
    x: clientX - press.offsetX,
    y: clientY - press.offsetY,
    width: press.width,
    height: press.height,
  });

  const beginPress = (
    event: ReactPointerEvent<HTMLElement>,
    itemId: string,
    fromBlankIndex: number | null,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    setPressedChip({ itemId, fromBlankIndex });
    const captureTarget = boardRef.current ?? event.currentTarget;
    try {
      captureTarget.setPointerCapture(event.pointerId);
    } catch {
      // The pointer can end before the element captures it.
    }

    const rect = event.currentTarget.getBoundingClientRect();
    pressRef.current = {
      pointerId: event.pointerId,
      itemId,
      fromBlankIndex,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      width: rect.width,
      height: rect.height,
      dragging: false,
    };
    pressStartRectRef.current = boxOf(rect);
  };

  const handleBoardPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const press = pressRef.current;
    if (!press || event.pointerId !== press.pointerId) return;
    const distance = Math.hypot(event.clientX - press.startX, event.clientY - press.startY);
    if (!press.dragging) {
      if (distance < TAP_MOVE_PX) return;
      press.dragging = true;
      setPressedChip(null);
      setDragState({
        itemId: press.itemId,
        fromBlankIndex: press.fromBlankIndex,
        offsetX: press.offsetX,
        offsetY: press.offsetY,
        x: event.clientX - press.offsetX,
        y: event.clientY - press.offsetY,
        width: press.width,
        height: press.height,
      });
    } else {
      setDragState((current) =>
        current
          ? {
              ...current,
              x: event.clientX - current.offsetX,
              y: event.clientY - current.offsetY,
            }
          : null,
      );
    }
    const bounds = dragBounds(press, event.clientX, event.clientY);
    setHoverBlankIndex(
      resolveBlankIndexFromPointer(event.clientX, event.clientY, blankRefs.current, bounds),
    );
    setHoverPool(
      isPointInRect(event.clientX, event.clientY, poolRef.current?.getBoundingClientRect()),
    );
  };

  const finishPress = (event: ReactPointerEvent<HTMLElement>) => {
    const press = pressRef.current;
    if (!press || event.pointerId !== press.pointerId) return;
    pressRef.current = null;
    const bounds = dragBounds(press, event.clientX, event.clientY);
    const slotIndex = resolveBlankIndexFromPointer(
      event.clientX,
      event.clientY,
      blankRefs.current,
      bounds,
    );

    // Where the dragged copy was released, so a drop can glide into place.
    const releasedAt: FlightBox | null = dragState
      ? { left: dragState.x, top: dragState.y, width: dragState.width, height: dragState.height }
      : null;

    if (!press.dragging) {
      if (event.type === "pointercancel") {
        endDrag();
        return;
      }
      if (press.fromBlankIndex !== null) {
        const armed = selectedItemIdRef.current;
        if (armed && armed !== press.itemId && !choicesRef.current.includes(armed)) {
          // A keyboard-selected bank word replaces the word in this blank.
          const from = bankButtonRefs.current.get(armed)?.getBoundingClientRect();
          placeWordInBlank(press.fromBlankIndex, armed, null);
          setArmedItem(null);
          if (from) startFlight(armed, boxOf(from), { kind: "blank", blankIndex: press.fromBlankIndex });
        } else {
          // Tap a placed word: it flies back to its own spot in the bank.
          returnWordToBank(press.fromBlankIndex, press.itemId);
        }
      } else {
        // Tap a bank word: it flies into the first empty blank.
        const source = bankButtonRefs.current.get(press.itemId)?.getBoundingClientRect();
        placeBankItemInFirstEmptyBlank(press.itemId, source ?? undefined);
      }
      endDrag();
      return;
    }

    if (slotIndex !== null) {
      const before = choicesRef.current;
      const next = wordDropPlace(before, slotIndex, press.itemId, press.fromBlankIndex);
      commitChoices(next);
      const moved = next[slotIndex] === press.itemId && before[slotIndex] !== press.itemId;
      if (moved && releasedAt) {
        startFlight(press.itemId, releasedAt, { kind: "blank", blankIndex: slotIndex });
      }
    } else if (press.fromBlankIndex !== null) {
      // Dragged out of its blank and released anywhere else: back to its bank spot.
      returnWordToBank(press.fromBlankIndex, press.itemId, releasedAt ?? undefined);
    } else if (releasedAt && pressStartRectRef.current) {
      // A bank word dropped on nothing glides back to where it started.
      startFlight(press.itemId, releasedAt, { kind: "bank" });
    }
    setArmedItem(null);
    endDrag();
  };

  // iOS starts text selection, the long-press callout or a pane scroll on a
  // held chip and then cancels the pointer mid-drag. A non-passive
  // touchstart that calls preventDefault stops that; pointer events still fire.
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const onTouchStart = (event: TouchEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target?.closest("#word-drop-bank button, [data-word-drop-slot]")) return;
      if (event.cancelable) event.preventDefault();
    };
    board.addEventListener("touchstart", onTouchStart, { passive: false });
    return () => board.removeEventListener("touchstart", onTouchStart);
  }, []);

  useLayoutEffect(() => {
    const itemId = pendingBankFocusId.current;
    if (!itemId || choices.includes(itemId)) return;
    const button = bankButtonRefs.current.get(itemId);
    if (!button) return;
    pendingBankFocusId.current = null;
    button.focus();
  }, [choices]);

  // Keyboard: Enter or Space on a bank word places it in the first empty blank,
  // the same as a tap. Focus moves on to the next bank word so repeated presses
  // keep filling blanks.
  const placeBankItemFromKeyboard = (itemId: string) => {
    const current = choicesRef.current;
    if (current.includes(itemId) || current.every((choice) => choice.length > 0)) return;
    placeBankItemInFirstEmptyBlank(itemId);
    const order = bankItemsRef.current.map((item) => item.id);
    const start = order.indexOf(itemId);
    for (let step = 1; step <= order.length; step += 1) {
      const candidate = order[(start + step) % order.length];
      if (!candidate || candidate === itemId) continue;
      if (choicesRef.current.includes(candidate)) continue;
      const button = bankButtonRefs.current.get(candidate);
      if (button) {
        button.focus();
        break;
      }
    }
  };

  const activateBlankFromKeyboard = (blankIndex: number) => {
    const armed = selectedItemIdRef.current;
    if (armed && !choicesRef.current.includes(armed)) {
      const from = bankButtonRefs.current.get(armed)?.getBoundingClientRect();
      placeWordInBlank(blankIndex, armed, null);
      setArmedItem(null);
      if (from) startFlight(armed, boxOf(from), { kind: "blank", blankIndex });
      return;
    }
    const itemId = choicesRef.current[blankIndex];
    if (!itemId) return;
    returnWordToBank(blankIndex, itemId);
  };

  useLayoutEffect(() => {
    if (!flight || flight.to) return;
    const target = flightTargetRef.current;
    let destination: HTMLElement | null | undefined = null;
    if (target?.kind === "bank") {
      destination = bankButtonRefs.current.get(flight.itemId);
    } else if (target?.kind === "blank") {
      const slot = blankRefs.current[target.blankIndex];
      destination = slot?.querySelector<HTMLElement>("[data-word-drop-slot-chip]") ?? slot;
    }
    const rect = destination?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      setFlight(null);
      return;
    }
    setFlight({ ...flight, to: boxOf(rect) });
  }, [flight, choices]);

  const flightTimerRef = useRef<number | null>(null);
  const flightAnimationRef = useRef<Animation | null>(null);

  const finishFlight = useCallback((key: number) => {
    if (flightRef.current?.key === key) setFlight(null);
  }, []);

  // The flying copy renders through a portal that mounts after paint, so the
  // animation starts when the node attaches, not in a layout effect.
  const playFlight = useCallback(
    (node: HTMLDivElement | null, current: WordFlight | null) => {
      if (!node || !current?.to) return;
      if (flightAnimationRef.current) return;
      const dx = current.to.left - current.from.left;
      const dy = current.to.top - current.from.top;
      const sx = current.to.width / Math.max(1, current.from.width);
      const sy = current.to.height / Math.max(1, current.from.height);
      if (typeof node.animate === "function") {
        const animation = node.animate(
          [
            { transform: "translate(0px, 0px) scale(1, 1)" },
            { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
          ],
          { duration: FLIGHT_MS, easing: FLIGHT_EASING, fill: "forwards" },
        );
        animation.onfinish = () => finishFlight(current.key);
        flightAnimationRef.current = animation;
      }
    },
    [finishFlight],
  );

  const attachFlightNode = useCallback(
    (node: HTMLDivElement | null) => {
      flightNodeRef.current = node;
      playFlight(node, flightRef.current);
    },
    [playFlight],
  );

  useLayoutEffect(() => {
    if (flight?.to) playFlight(flightNodeRef.current, flight);
  }, [flight, playFlight]);

  useEffect(() => {
    if (!flight?.to) return;
    const key = flight.key;
    flightTimerRef.current = window.setTimeout(() => finishFlight(key), FLIGHT_MS + 120);
    return () => {
      if (flightTimerRef.current !== null) window.clearTimeout(flightTimerRef.current);
      flightTimerRef.current = null;
      flightAnimationRef.current?.cancel();
      flightAnimationRef.current = null;
    };
  }, [flight, finishFlight]);

  const blankSlotClass = (index: number, filled: boolean) =>
    cn(
      filled ? lessonBlankSlotFilledClass : lessonBlankSlotClass,
      "align-middle transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#031F82]",
      hoverBlankIndex === index && "bg-[#E8F6FC]/60",
      pressedChip?.fromBlankIndex === index && !dragState && "-translate-y-0.5",
    );

  const visibleBlankWord = (index: number) => {
    const itemId = choices[index];
    if (!itemId) return "";
    if (dragState?.fromBlankIndex === index) return "";
    return labelFor(itemId);
  };

  // The sentence re-wraps as words go into its blanks, which pushed the word
  // bank up or down under the learner's finger on narrow phones. An invisible
  // copy with the longest word in every blank shares the same grid cell, so
  // the sentence keeps its tallest height from the start and the bank stays put.
  const renderSentence = (reserve: boolean) => {
    const wordIn = (blankIndex: number) =>
      reserve ? longestBankLabel : visibleBlankWord(blankIndex);
    return (
        <p
          className={cn(lessonNarrativeClass, "mb-5 text-[22px] [grid-area:1/1]", reserve && "invisible")}
          aria-hidden={reserve || undefined}
        >
          {parts.map((part, index) => {
            const attached = index > 0 ? splitLeadingPunctuation(part) : null;
            const text = attached ? attached.rest : part;
            const blankIndex = index - 1;
            return (
              <span key={`${part}-${index}`}>
                {attached ? (
                  <span className="inline-flex items-baseline whitespace-nowrap align-middle">
                    <button
                      type="button"
                      ref={
                        reserve
                          ? undefined
                          : (node) => {
                              blankRefs.current[blankIndex] = node;
                            }
                      }
                      tabIndex={reserve ? -1 : undefined}
                      data-word-drop-slot={reserve ? undefined : blankIndex}
                      aria-label={
                        visibleBlankWord(blankIndex)
                          ? `Blank, ${visibleBlankWord(blankIndex)}. Return to the word bank.`
                          : "Blank. Drag a word here."
                      }
                      onKeyDown={(event) => {
                        if (event.repeat) return;
                        if (event.key !== "Enter" && event.key !== " ") return;
                        event.preventDefault();
                        activateBlankFromKeyboard(blankIndex);
                      }}
                      onPointerDown={(event) => {
                        if (reserve) return;
                        const itemId = choices[blankIndex];
                        if (!itemId) {
                          const armed = selectedItemIdRef.current;
                          if (!armed) return;
                          event.preventDefault();
                          const from = bankButtonRefs.current.get(armed)?.getBoundingClientRect();
                          placeWordInBlank(blankIndex, armed, null);
                          setArmedItem(null);
                          if (from) startFlight(armed, boxOf(from), { kind: "blank", blankIndex });
                          return;
                        }
                        beginPress(event, itemId, blankIndex);
                      }}
                      className={cn(
                        blankSlotClass(blankIndex, Boolean(wordIn(blankIndex))),
                        "select-none text-[22px]",
                        choices[blankIndex] && "cursor-grab touch-none",
                      )}
                    >
                      {wordIn(blankIndex) ? (
                        <span
                          data-word-drop-slot-chip={reserve ? undefined : ""}
                          className={cn(
                            lessonSortPoolChipClass,
                            "text-[20px]",
                            !reserve &&
                              choices[blankIndex] &&
                              isFlying(choices[blankIndex]!) &&
                              "opacity-0",
                          )}
                        >
                          <AnswerEmojiLabel label={wordIn(blankIndex)} />
                        </span>
                      ) : null}
                    </button>
                    {attached.punctuation ? (
                      <span className="ml-0.5">{attached.punctuation}</span>
                    ) : null}
                  </span>
                ) : null}
                {text}
              </span>
            );
          })}
        </p>
    );
  };

  return (
    <div
      ref={boardRef}
      className="lesson-touch-target space-y-4"
      style={{ touchAction: "none" }}
      onContextMenu={(event) => event.preventDefault()}
      onPointerMove={handleBoardPointerMove}
      onPointerUp={finishPress}
      onPointerCancel={finishPress}
    >
      <div className="grid">
        {renderSentence(false)}
        {renderSentence(true)}
      </div>

      <div
        ref={poolRef}
        id="word-drop-bank"
        className={cn(
          "flex min-h-12 flex-wrap items-center justify-center gap-3",
          hoverPool && dragState?.fromBlankIndex !== null && "bg-[#E8F6FC]/40",
        )}
      >
        {bankItems.map((item) => {
          if (choices.includes(item.id)) {
            // Keep the word's spot so the other chips never reflow under the
            // learner's finger when a word moves into a blank.
            return (
              <span
                key={item.id}
                aria-hidden
                data-word-drop-placeholder
                className={cn(lessonSortPoolChipClass, "invisible text-[20px]")}
              >
                <AnswerEmojiLabel label={item.label} />
              </span>
            );
          }
          return (
            <button
              key={item.id}
              ref={(node) => {
                if (node) bankButtonRefs.current.set(item.id, node);
                else bankButtonRefs.current.delete(item.id);
              }}
              type="button"
              data-word-drop-bank-item={item.id}
              onKeyDown={(event) => {
                if (event.repeat) return;
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                placeBankItemFromKeyboard(item.id);
              }}
              onPointerDown={(event) => {
                beginPress(event, item.id, null);
              }}
              className={cn(
                lessonSortPoolChipClass,
                "lesson-touch-target text-[20px]",
                isFlying(item.id) && "opacity-0",
                pressedChip?.itemId === item.id &&
                  pressedChip.fromBlankIndex === null &&
                  !dragState &&
                  "-translate-y-0.5 shadow-[0_6px_0_rgba(3,31,130,0.18)]",
                dragState?.itemId === item.id &&
                  dragState.fromBlankIndex === null &&
                  "opacity-40",
              )}
              aria-label={item.label}
              style={{ touchAction: "none" }}
            >
              <AnswerEmojiLabel label={item.label} />
            </button>
          );
        })}
      </div>

      {flight ? (
        <OverlayPortal className="overflow-visible">
          <div
            key={flight.key}
            ref={attachFlightNode}
            aria-hidden
            data-word-drop-flight={flight.itemId}
            className={cn(lessonSortPoolChipClass, "pointer-events-none fixed text-[20px]")}
            style={{
              position: "fixed",
              left: flight.from.left,
              top: flight.from.top,
              width: flight.from.width,
              minHeight: flight.from.height,
              transformOrigin: "top left",
              transform: flight.to
                ? `translate(${flight.to.left - flight.from.left}px, ${flight.to.top - flight.from.top}px) scale(${flight.to.width / Math.max(1, flight.from.width)}, ${flight.to.height / Math.max(1, flight.from.height)})`
                : undefined,
            }}
          >
            <AnswerEmojiLabel label={labelFor(flight.itemId)} />
          </div>
        </OverlayPortal>
      ) : null}

      {dragState ? (
        <OverlayPortal className="overflow-visible">
          <div
            className={cn(
              lessonSortPoolChipClass,
              "pointer-events-none fixed",
            )}
            style={{
              position: "fixed",
              left: dragState.x,
              top: dragState.y,
              width: dragState.width,
              minHeight: dragState.height,
            }}
          >
            <AnswerEmojiLabel label={labelFor(dragState.itemId)} />
          </div>
        </OverlayPortal>
      ) : null}
    </div>
  );
});
