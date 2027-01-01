"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "@/components/academy/lesson/medal-closure.css";
import { MEDAL_CLOSURE_ASSET_BASE } from "@/lib/academy/lessons/medal-closure/medal-closure-gate";
import { runMedalClosure } from "@/lib/academy/lessons/medal-closure/run-medal-closure";
import { medalClosureSkills } from "@/lib/academy/lessons/medal-closure/skill-faces";

type LessonMedalClosureProps = {
  lessonNumber: 7 | 8 | 9;
  moduleNumber: number;
};

/**
 * Locked Lesson 7, 8, and 9 medal beat. Completion and points screens stay
 * on the existing closure pane. Skill names come from the module registry.
 */
export function LessonMedalClosure({ lessonNumber, moduleNumber }: LessonMedalClosureProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [markup, setMarkup] = useState<string | null>(null);
  const skills = useMemo(() => medalClosureSkills(moduleNumber), [moduleNumber]);

  useEffect(() => {
    let cancelled = false;
    void fetch(`${MEDAL_CLOSURE_ASSET_BASE}/slots-r1.html`)
      .then((response) => response.text())
      .then((html) => {
        if (!cancelled) setMarkup(html);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const screen = screenRef.current;
    if (!host || !screen || !markup) return;
    // Write the prototype slots once. A parent re-render must not reset the
    // medal faces or restart the locked timeline.
    if (screen.dataset.slotsMounted !== "1") {
      screen.insertAdjacentHTML("afterbegin", markup);
      screen.dataset.slotsMounted = "1";
    }
    const fit = () => {
      const parent = host.parentElement;
      if (!parent) return;
      const scale = Math.min(1, parent.clientWidth / 390, parent.clientHeight / 844);
      host.style.transform = `scale(${scale})`;
      host.style.marginBottom = `${(scale - 1) * 844}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    let stop: (() => void) | undefined;
    let cancelled = false;
    void runMedalClosure(host, lessonNumber, moduleNumber, skills).then((dispose) => {
      if (cancelled) dispose();
      else stop = dispose;
    });
    return () => {
      cancelled = true;
      stop?.();
      window.removeEventListener("resize", fit);
    };
  }, [lessonNumber, markup, moduleNumber, skills]);

  return (
    <div
      className="medal-closure-stage"
      data-medal-closure-lesson={lessonNumber}
      data-medal-closure-module={moduleNumber}
      ref={hostRef}
    >
      <div
        className="screen"
        data-lesson={lessonNumber}
        data-module={moduleNumber}
        ref={screenRef}
      >
        <div className="medal-copy" aria-live="polite">
          <p className="eyebrow" />
          <h1 />
          <p className="support" />
        </div>
      </div>
    </div>
  );
}
