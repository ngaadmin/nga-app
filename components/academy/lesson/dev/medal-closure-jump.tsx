"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createGuestAccessSession,
  readUserSession,
  saveUserSession,
} from "@/lib/onboarding/guest-session";
import type { MasteryCohort } from "@/lib/dashboard/mastery-cohort";

const COHORTS: MasteryCohort[] = ["explorer", "pathfinder", "maverick"];
const LESSONS = [7, 8, 9] as const;

function lessonHref(lesson: number, jump: "last" | "closure") {
  return `/dashboard/academy/lesson/${lesson}?closeJump=${jump}`;
}

export function MedalClosureJump() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const open = (cohort: MasteryCohort, lesson: number, jump: "last" | "closure") => {
    const key = `${cohort}-${lesson}-${jump}`;
    setBusy(key);
    const existing = readUserSession();
    if (!existing || existing.curriculumCohort !== cohort) {
      saveUserSession(
        createGuestAccessSession({
          username: existing?.username?.trim() || "Cath",
          genericProfileId: existing?.genericProfileId,
          curriculumCohort: cohort,
        }),
      );
    }
    router.push(lessonHref(lesson, jump));
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 bg-white px-5 py-6 text-[#14213D]">
      <h1 className="font-heading text-2xl font-extrabold text-[#031F82]">Medal closure jump</h1>
      <p className="text-sm leading-5">
        Preview only. Each button opens the real Module 1 lesson. Finish the last question, or land on the closure, and the same completion, points, and medal screens play.
      </p>
      {COHORTS.map((cohort) => (
        <section key={cohort} className="rounded-2xl bg-[#F7F8FC] p-3">
          <h2 className="mb-2 text-base font-semibold capitalize">{cohort}</h2>
          <div className="flex flex-col gap-2">
            {LESSONS.map((lesson) => (
              <div key={lesson} className="flex flex-col gap-1">
                <p className="text-sm font-semibold">Lesson {lesson}</p>
                <button
                  type="button"
                  className="h-11 rounded-full bg-[#031F82] px-4 text-sm font-semibold text-white"
                  disabled={busy !== null}
                  onClick={() => open(cohort, lesson, "last")}
                >
                  Open last question
                </button>
                <button
                  type="button"
                  className="h-11 rounded-full bg-[#FFA503] px-4 text-sm font-semibold text-[#031F82]"
                  disabled={busy !== null}
                  onClick={() => open(cohort, lesson, "closure")}
                >
                  Open closure
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
