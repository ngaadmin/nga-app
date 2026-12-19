import { useSurfaceCopy } from "@/components/launchpad/venture/surface-copy";
import type { LaunchpadLogoPickerScreen, LaunchpadNamePickerScreen, LaunchpadTaskScreen } from "@/lib/launchpad/content/types";
import { TaskScreen } from "@/components/launchpad/venture/task-screen-renderer";
import { identityTaskKind, LogoBuilder, NameForm } from "@/components/launchpad/venture/identity/picker-screens";
import { BTN_CYAN_COMPACT, BTN_CYAN_OUTLINE_COMPACT, Heading, TrailCrumb } from "@/components/launchpad/venture-test/venture-test-ui";
import { COME_BACK_LATER_COPY } from "@/lib/launchpad/venture-test/come-back-later";
import { neutralTitle } from "@/lib/launchpad/venture-test/handbook";

/**
 * Workbook page. Previous and Next move freely between tasks; the learner
 * stays here until every task in the bronze is done. The task body is its
 * typed screens from the content payload, drawn by the task screen registry.
 */
export function TaskWorkbook(props: {
  level: number;
  tasks: readonly { id: string; title: string; done: boolean; screens: readonly LaunchpadTaskScreen[]; ctaLabel?: string }[];
  /** Small uppercase line over the title, e.g. the silver "Build your identity". */
  eyebrow?: string;
  index: number;
  onBuilding: () => void;
  onCorridor: () => void;
  onExit: () => void;
  onJump: (index: number) => void;
  onPrevious: () => void;
  onNext: () => void;
  /** Picker steps keep Next off until a choice is made; `nextHint` says what is missing. */
  nextDisabled?: boolean;
  nextHint?: string;
  /**
   * Paged task: only this page's screen shows, Previous and Next move a page
   * at a time (Previous on the first page goes to the task before).
   */
  page?: { index: number; count: number; screen: LaunchpadTaskScreen };
  /** Set on tasks that allow it: saves the partial answer as a draft, leaves the task open and moves on. */
  onComeBackLater?: () => void;
  /** Overrides the forward label (the optional last goal reads "Add this goal"). */
  forwardLabel?: string;
  /** Optional last goal (Final J11): "Skip for now" saves nothing and moves on. */
  onSkip?: () => void;
}) {
  const s = useSurfaceCopy();
  const { tasks, index } = props;
  const task = tasks[index];
  if (!task) return null;
  const isLast = index === tasks.length - 1;
  const single = tasks.length === 1;
  const page = props.page;
  const kind = page ? null : identityTaskKind(task.screens);
  const lastPage = !page || page.index === page.count - 1;
  const forward = props.forwardLabel ?? (lastPage ? (task.ctaLabel ?? (isLast ? "Finish ›" : "Next ›")) : "Next ›");
  const showPrevious = !single || (page && page.index > 0);
  const previousDisabled = index === 0 && (!page || page.index === 0);
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      {/* AC2: the body takes what's left and the nav stays pinned below it. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" data-workbook-body="">
      <TrailCrumb level={props.level} current={neutralTitle(task.title)} onBuilding={props.onBuilding} onCorridor={props.onCorridor} />
      <div className="mx-5 mt-2.5 flex justify-between font-sans text-[16px] font-semibold leading-[23px]">
        <button type="button" onClick={props.onExit} className="text-nga-slate">
          ✕ Exit
        </button>
        {!single && (
          <span className="text-nga-secondary-shadow">
            Task {index + 1} of {tasks.length}
          </span>
        )}
        {single && page && page.count > 1 && (
          <span className="text-nga-secondary-shadow" data-page-count="">
            Step {page.index + 1} of {page.count}
          </span>
        )}
      </div>
      {!single && (
      <div className="mb-0.5 mt-2.5 flex items-center justify-center gap-2.5" role="group" aria-label={s.chrome.tasks}>
        {tasks.map((t, i) => {
          const cur = i === index;
          const tone = cur ? "bg-nga-secondary text-white" : t.done ? "bg-nga-panel text-nga-ink" : "bg-nga-mist text-nga-slate";
          return (
            <span key={t.id} className="contents">
              {i > 0 && <span className="h-[3px] w-[26px] bg-nga-mist" aria-hidden="true" />}
              <button
                type="button"
                onClick={() => props.onJump(i)}
                aria-current={cur ? "step" : undefined}
                aria-label={`Task ${i + 1}${t.done ? ", done" : ""}`}
                className={`inline-flex size-11 items-center justify-center rounded-full font-sans text-[16px] font-bold leading-none ${tone}`}
              >
                {i + 1}
              </button>
            </span>
          );
        })}
      </div>
      )}
      {props.eyebrow && (
        <p className="mx-6 mt-3 font-sans text-[16px] font-semibold leading-[23px] text-[#4A5568]" data-eyebrow="">
          {props.eyebrow}
        </p>
      )}
      <Heading className={kind ? "!mx-6 mb-1.5 !mt-6" : "mb-2.5 mt-6 short:mb-1.5 short:mt-4"}>{neutralTitle(task.title)}</Heading>
      {kind === "logo" && <LogoBuilder key={task.id} screens={task.screens as readonly LaunchpadLogoPickerScreen[]} />}
      {kind === "name" && <NameForm key={task.id} screens={task.screens as readonly LaunchpadNamePickerScreen[]} />}
      {page && <TaskScreen key={page.screen.id} screen={page.screen} />}
      {!kind &&
        !page &&
        task.screens.map((screen) => (
          <TaskScreen key={screen.id} screen={screen} />
        ))}
      {props.nextDisabled && props.nextHint && (
        <p id="workbook-next-hint" className="mx-5 mb-2 text-center font-sans text-[16px] leading-[23px] text-nga-slate">
          {props.nextHint}
        </p>
      )}
      {props.onSkip && (
        <div className="mx-5 mb-2 flex justify-center">
          <button
            type="button"
            onClick={props.onNext}
            disabled={props.nextDisabled}
            aria-describedby={props.nextDisabled && props.nextHint ? "workbook-next-hint" : undefined}
            className={`${BTN_CYAN_COMPACT} text-[16px] disabled:opacity-50`}
            data-workbook-next=""
          >
            {forward}
          </button>
        </div>
      )}
      </div>
      {/* Forward button sits in the middle column so it stays clear of the fixed bottom-right Feedback pill on a phone. */}
      <div className="mx-5 mt-auto grid flex-none grid-cols-[1fr_auto_1fr] items-center gap-3 pb-4 pt-2 short:pb-3" data-workbook-nav="">
        <div className="justify-self-start">
        {showPrevious && (
          <button type="button" onClick={props.onPrevious} disabled={previousDisabled} className={BTN_CYAN_OUTLINE_COMPACT} data-workbook-previous="">
            ‹ Previous
          </button>
        )}
        </div>
        {props.onSkip ? (
          <button
            type="button"
            onClick={props.onSkip}
            className="inline-flex h-11 flex-none items-center justify-center rounded-full bg-[#E7F8FC] px-5 font-heading text-[16px] font-bold leading-none text-[#0A8FA8]"
            data-skip-for-now=""
          >
            {s.chrome.skipForNow}
          </button>
        ) : (
          <button
            type="button"
            onClick={props.onNext}
            disabled={props.nextDisabled}
            aria-describedby={props.nextDisabled && props.nextHint ? "workbook-next-hint" : undefined}
            className={`${BTN_CYAN_COMPACT} disabled:opacity-50`}
            data-workbook-next=""
          >
            {forward}
          </button>
        )}
      </div>
      {props.onComeBackLater && (
        <div className="mx-5 -mt-1 pb-4 text-center">
          <button
            type="button"
            onClick={props.onComeBackLater}
            className="min-h-11 px-3 font-sans text-[16px] font-semibold leading-[23px] text-nga-slate underline underline-offset-4"
            data-come-back-later=""
          >
            {COME_BACK_LATER_COPY.button}
          </button>
        </div>
      )}
    </section>
  );
}
