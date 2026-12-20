"use client";

import { useState, type ReactNode } from "react";
import type { LaunchpadAnswers, LaunchpadAnswer } from "@/lib/launchpad/content/answers";
import type { LaunchpadDeliveryScreen, LaunchpadFloor } from "@/lib/launchpad/content/types";
import { deliveryLookups, keptAmount, moneyText, parsePaid } from "@/lib/launchpad/content/delivery/logic";
import { getReadyOf, recordJobOf, wrapUpJobOf } from "@/lib/launchpad/content/answers";
import { BronzeFirstLead, LESSON_BODY, LESSON_HINT, LESSON_PICK, LessonContinue, LessonSurface, ScreenPrompt } from "@/components/launchpad/venture/screens/screen-ui";
import { SCRIBBLE_SRC, scribbleSrc, type ScribbleName, isScribbleName } from "@/components/launchpad/venture/handbook/scribble-mark";

function scribble(name: string): string | undefined {
  return isScribbleName(name) ? scribbleSrc(name) : undefined;
}

function Chevron() {
  return (
    <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true" className="ml-1 inline-block">
      <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Tick() {
  return (
    <span className="mt-0.5 flex size-[22px] flex-none items-center justify-center rounded-full bg-[#E7F8FC]" aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path d="M2.2 6.2 4.8 8.8 9.8 3.4" stroke="#0CC1E0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function InlinePick({
  before,
  after,
  value,
  emptyLabel,
  options,
  onChange,
}: {
  before: string;
  after: string;
  value: string;
  emptyLabel: string;
  options: readonly { id: string; label: string }[];
  onChange: (id: string) => void;
}) {
  const picked = options.find((option) => option.id === value);
  return (
    <p className={`mb-[18px] ${LESSON_BODY}`}>
      {before}
      <span className="relative inline-block">
        <span className={picked ? LESSON_PICK : "font-sans text-[18px] font-semibold leading-[26px] text-[#8A94A8] underline decoration-[#8A94A8] decoration-[1.5px] underline-offset-[3px]"}>
          {picked?.label || emptyLabel}
          <Chevron />
        </span>
        <select
          aria-label={before.trim()}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="absolute inset-0 z-overlay h-full w-full cursor-pointer opacity-0"
        >
          <option value="">{emptyLabel}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </select>
      </span>
      {after}
    </p>
  );
}

function Replay({ before, value, after, tight = false }: { before: string; value: string; after: string; tight?: boolean }) {
  return (
    <p className={`${tight ? "mb-1" : "mb-[18px]"} border-l-[3px] border-[#0CC1E0] pl-3 ${LESSON_BODY}`}>
      {before}
      {value ? <span className="font-semibold">{value}</span> : null}
      {after}
    </p>
  );
}

function Doodle({ name, size = 56, bottom = 100 }: { name: string; size?: number; bottom?: number }) {
  const src = scribble(name);
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      draggable={false}
      data-scribble-large={name}
      className="pointer-events-none absolute right-7 z-raised h-auto mix-blend-multiply"
      style={{ width: size, bottom }}
    />
  );
}

export function DeliveryFlow({
  screen,
  answers,
  floors,
  onExit,
  onFinish,
}: {
  screen: LaunchpadDeliveryScreen;
  answers?: LaunchpadAnswers;
  floors: readonly LaunchpadFloor[];
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  const lookups = deliveryLookups(screen, floors, answers);
  if (screen.step === "ready" && screen.ready) {
    return <ReadyScreens screen={screen} copy={screen.ready} remind={lookups.remind} gear={lookups.gear} answers={answers} onExit={onExit} onFinish={onFinish} />;
  }
  if (screen.step === "wrap" && screen.wrap) {
    return <WrapScreens screen={screen} copy={screen.wrap} proof={lookups.proof} payment={lookups.payment} feedback={lookups.feedback} answers={answers} onExit={onExit} onFinish={onFinish} />;
  }
  if (screen.step === "record" && screen.record) {
    return <RecordScreens screen={screen} copy={screen.record} lookups={lookups} answers={answers} onExit={onExit} onFinish={onFinish} />;
  }
  return null;
}

function ReadyScreens({
  screen,
  copy,
  remind,
  gear,
  answers,
  onExit,
  onFinish,
}: {
  screen: LaunchpadDeliveryScreen;
  copy: NonNullable<LaunchpadDeliveryScreen["ready"]>;
  remind: string;
  gear: readonly string[];
  answers?: LaunchpadAnswers;
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  const saved = getReadyOf(answers, screen.answerKey);
  const [page, setPage] = useState(0);
  const [about, setAbout] = useState(saved?.remindAbout ?? "");
  const [travel, setTravel] = useState(saved?.travelHow ?? "");
  const [leave, setLeave] = useState(saved?.leaveEarly ?? (copy.hideLeave ? (copy.leaveOptions[0]?.id ?? "none") : ""));
  const [pack, setPack] = useState(saved?.packWhen ?? "");
  const hasDeliver = Boolean(screen.deliverFrom);
  const ready = page === 0
    ? copy.aboutOptions.some((row) => row.id === about) && (hasDeliver || copy.travelOptions.some((row) => row.id === travel))
    : page === 1
      ? (hasDeliver ? copy.travelOptions.some((row) => row.id === travel) : true) && (copy.hideLeave || copy.leaveOptions.some((row) => row.id === leave)) && copy.packOptions.some((row) => row.id === pack)
      : true;
  const finish = () => {
    if (!ready) return;
    if (page < 2) {
      setPage(page + 1);
      return;
    }
    onFinish({ kind: "get-ready", version: 1, remindAbout: about, travelHow: travel, leaveEarly: copy.hideLeave ? (copy.leaveOptions[0]?.id ?? "none") : leave, packWhen: pack });
  };
  return (
    <Shell screen={screen} page={page} ready={ready} onBack={() => (page === 0 ? onExit() : setPage(page - 1))} onNext={finish}>
      {page === 0 ? (
        <>
          <BronzeFirstLead flush question={screen.question} context={screen.context} guidance={screen.guidance} />
          {hasDeliver ? (
            <Replay before={copy.remindBefore} value={remind} after={copy.remindAfter} />
          ) : (
            <InlinePick before={copy.travelBefore} after={copy.travelAfter} value={travel} emptyLabel={copy.emptyLabel} options={copy.travelOptions} onChange={setTravel} />
          )}
          <InlinePick before={copy.aboutBefore} after={copy.aboutAfter} value={about} emptyLabel={copy.emptyLabel} options={copy.aboutOptions} onChange={setAbout} />
        </>
      ) : null}
      {page === 1 ? (
        <>
          {hasDeliver ? <InlinePick before={copy.travelBefore} after={copy.travelAfter} value={travel} emptyLabel={copy.emptyLabel} options={copy.travelOptions} onChange={setTravel} /> : null}
          {copy.hideLeave ? null : <InlinePick before={copy.leaveBefore} after={copy.leaveAfter} value={leave} emptyLabel={copy.emptyLabel} options={copy.leaveOptions} onChange={setLeave} />}
          <InlinePick before={copy.packBefore} after={copy.packAfter} value={pack} emptyLabel={copy.emptyLabel} options={copy.packOptions} onChange={setPack} />
        </>
      ) : null}
      {page === 2 ? (
        <>
          <ScreenPrompt tone="section">{copy.packTitle}</ScreenPrompt>
          {gear.length === 0 ? (
            <p className={`mt-3 ${LESSON_BODY}`}>{copy.packEmpty}</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {gear.map((item) => (
                <li key={item} className={`flex items-start gap-2.5 ${LESSON_BODY}`}>
                  <Tick />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
          <p className={`mt-[18px] ${LESSON_HINT}`}>{copy.note}</p>
        </>
      ) : null}
    </Shell>
  );
}

function WrapScreens({
  screen,
  copy,
  proof,
  payment,
  feedback,
  answers,
  onExit,
  onFinish,
}: {
  screen: LaunchpadDeliveryScreen;
  copy: NonNullable<LaunchpadDeliveryScreen["wrap"]>;
  proof: string;
  payment: string;
  feedback: string;
  answers?: LaunchpadAnswers;
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  const saved = wrapUpJobOf(answers, screen.answerKey);
  const [page, setPage] = useState(0);
  const [askPay, setAskPay] = useState(saved?.paymentWhen ?? "");
  const [ask, setAsk] = useState(saved?.feedbackQuestion ?? "");
  const [when, setWhen] = useState(saved?.trackerWhen ?? "");
  const asksReady = copy.askPayOptions.some((row) => row.id === askPay) && copy.askOptions.some((row) => row.id === ask) && copy.whenOptions.some((row) => row.id === when);
  const ready = page === 0 || asksReady;
  const finish = () => {
    if (!ready) return;
    if (page < 1) {
      setPage(page + 1);
      return;
    }
    onFinish({ kind: "wrap-up-job", version: 1, paymentWhen: askPay, feedbackQuestion: ask, trackerWhen: when });
  };
  return (
    <Shell screen={screen} page={page} pages={2} doodle={page === 0 ? screen.doodles[0] : screen.doodles[1]} ready={ready} onBack={() => (page === 0 ? onExit() : setPage(0))} onNext={finish}>
      {page === 0 ? (
        <>
          <BronzeFirstLead flush question={screen.question} context={screen.context} guidance={screen.guidance} />
          {copy.hideProof || !screen.deliverFrom ? null : <Replay before={copy.proofBefore} value={proof} after={copy.proofAfter} />}
          <Replay before={copy.paymentBefore} value={payment} after={copy.paymentAfter} />
          <Replay before={copy.feedbackLines?.length && feedback ? "" : copy.feedbackBefore} value={feedback} after={copy.feedbackLines?.length && feedback ? "" : copy.feedbackAfter} />
        </>
      ) : null}
      {page === 1 ? (
        <>
          <InlinePick before={copy.askPayBefore} after={copy.askPayAfter} value={askPay} emptyLabel={copy.emptyLabel} options={copy.askPayOptions} onChange={setAskPay} />
          <InlinePick before={copy.askBefore} after={copy.askAfter} value={ask} emptyLabel={copy.emptyLabel} options={copy.askOptions} onChange={setAsk} />
          {copy.trackerLine ? <Replay before={copy.trackerLine} value="" after="" /> : null}
          <InlinePick before={copy.whenBefore} after={copy.whenAfter} value={when} emptyLabel={copy.emptyLabel} options={copy.whenOptions} onChange={setWhen} />
          {copy.note ? <p className={LESSON_HINT}>{copy.note}</p> : null}
        </>
      ) : null}
    </Shell>
  );
}

type DraftJob = { serviceId: string; paid: string };

function RecordScreens({
  screen,
  copy,
  lookups,
  answers,
  onExit,
  onFinish,
}: {
  screen: LaunchpadDeliveryScreen;
  copy: NonNullable<LaunchpadDeliveryScreen["record"]>;
  lookups: ReturnType<typeof deliveryLookups>;
  answers?: LaunchpadAnswers;
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  const saved = recordJobOf(answers, screen.answerKey);
  const only = lookups.services.length === 1 ? lookups.services[0] : undefined;
  const [jobAt, setJobAt] = useState(0);
  const [jobs, setJobs] = useState<DraftJob[]>(() => {
    const rows = saved?.jobs.map((job) => ({ serviceId: job.serviceId, paid: String(job.paid) }));
    if (rows && rows.length) return rows;
    return [{ serviceId: only?.id ?? "", paid: "" }];
  });
  const job = jobs[jobAt] ?? jobs[0]!;
  const serviceId = job.serviceId || only?.id || "";
  const paid = parsePaid(job.paid, copy.paidMax);
  const cost = serviceId ? lookups.costFor(serviceId) : null;
  const price = serviceId ? lookups.priceFor(serviceId) : null;
  const kept = paid !== null ? keptAmount(paid, cost ?? 0) : null;
  const complete = (row: DraftJob) => Boolean((row.serviceId || only?.id) && parsePaid(row.paid, copy.paidMax) !== null);
  const currentComplete = complete(job);
  const ready = jobs.every(complete);
  const update = (next: DraftJob) => setJobs((rows) => rows.map((row, index) => (index === jobAt ? next : row)));
  const jobLabel = (index: number) => `Job ${index + 1}`;
  const serviceLabel = (row: DraftJob) =>
    lookups.services.find((service) => service.id === (row.serviceId || only?.id))?.label ?? "";
  const finish = () => {
    if (!ready) return;
    onFinish({
      kind: "record-job",
      version: 1,
      jobs: jobs.flatMap((row) => {
        const amount = parsePaid(row.paid, copy.paidMax);
        const id = row.serviceId || only?.id || "";
        return amount !== null && id ? [{ serviceId: id, paid: amount }] : [];
      }),
    });
  };
  const addJob = () => {
    if (!currentComplete) return;
    setJobs((rows) => [...rows, { serviceId: only?.id ?? "", paid: "" }]);
    setJobAt(jobs.length);
  };
  const back = () => {
    if (jobAt > 0) {
      if (!job.paid.trim()) setJobs((rows) => rows.slice(0, -1));
      setJobAt(jobAt - 1);
      return;
    }
    onExit();
  };
  return (
    <Shell screen={screen} page={0} pages={1} doodle={screen.doodles[2]} ready={ready} onBack={back} onNext={finish}>
      <>
          <BronzeFirstLead flush tight question={screen.question} context={screen.context} guidance={screen.guidance} />
          {jobs.length > 1 ? (
            <ul className="mb-3 flex flex-col gap-2" data-saved-jobs="">
              {jobs.map((row, index) => {
                if (index === jobAt) return null;
                const amount = parsePaid(row.paid, copy.paidMax);
                const name = serviceLabel(row);
                return (
                  <li key={`${index}-${row.serviceId}-${row.paid}`}>
                    <button
                      type="button"
                      onClick={() => setJobAt(index)}
                      className="flex w-full items-center gap-2 rounded-full bg-[#E7F8FC] px-3 py-1.5 text-left"
                    >
                      <Tick />
                      <span className="min-w-0 flex-1 font-sans text-[16px] font-semibold leading-6 text-[#19347D]">
                        {jobLabel(index)}
                        {name ? ` · ${name}` : ""}
                        {amount !== null ? ` · ${moneyText(amount)}` : ""}
                      </span>
                      {complete(row) ? (
                        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 font-sans text-[13px] font-semibold leading-5 text-[#0CC1E0]">
                          Saved
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {jobs.length > 1 ? (
            <p data-active-job="" className="mb-2 font-sans text-[16px] font-semibold leading-6 text-[#19347D]">
              {jobLabel(jobAt)}
            </p>
          ) : null}
          {only ? (
            <Replay tight before={copy.serviceBefore} value={only.label} after={copy.serviceAfter} />
          ) : (
            <InlinePick before={copy.serviceBefore} after={copy.serviceAfter} value={job.serviceId} emptyLabel={copy.emptyLabel} options={lookups.services} onChange={(id) => update({ ...job, serviceId: id })} />
          )}
          <Replay tight before={copy.priceBefore} value={price === null ? "" : moneyText(price)} after={copy.priceAfter} />
          <p className={`mb-2 ${LESSON_BODY}`}>
            {copy.paidBefore}
            <span className="mx-1 inline-flex h-8 w-[4.75rem] items-center gap-0 rounded-lg border-[1.5px] border-[#D5DAE3] bg-white pl-1.5">
              <span className="font-sans text-[18px] font-semibold leading-[26px] text-[#19347D]" aria-hidden="true">{copy.paidPrefix}</span>
              <input
                aria-label={copy.paidBefore.trim()}
                inputMode="decimal"
                placeholder={copy.paidHint}
                value={job.paid}
                onChange={(event) => update({ ...job, paid: event.target.value })}
                className="w-full min-w-0 bg-transparent pl-0 text-left font-sans text-[18px] font-semibold leading-[26px] text-[#19347D] outline-none placeholder:text-[16px] placeholder:font-normal placeholder:text-[#8A94A8]"
              />
            </span>
            {copy.paidAfter}
          </p>
          <Replay tight before={copy.costBefore} value={cost === null ? "" : moneyText(cost)} after={copy.costAfter} />
          <Replay tight before={copy.keptBefore} value={kept === null ? "" : moneyText(kept)} after={copy.keptAfter} />
          {kept !== null && kept <= 0 ? <p className={LESSON_HINT}>{copy.lowKeep}</p> : null}
          {copy.trackerLine ? <Replay tight before={copy.trackerLine} value="" after="" /> : null}
          <button
            type="button"
            onClick={addJob}
            disabled={!currentComplete}
            className="mb-1 font-sans text-[16px] font-semibold leading-6 text-[#0CC1E0] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {copy.addJob}
          </button>
          <p data-record-note="" className={`${LESSON_HINT} pr-[120px]`}>{copy.note}</p>
      </>
    </Shell>
  );
}

function Shell({
  screen,
  page,
  pages = 3,
  doodle,
  ready,
  onBack,
  onNext,
  children,
}: {
  screen: LaunchpadDeliveryScreen;
  page: number;
  pages?: number;
  doodle?: string;
  ready: boolean;
  onBack: () => void;
  onNext: () => void;
  children: ReactNode;
}) {
  const art = doodle ?? screen.doodles[page] ?? "";
  const record = screen.step === "record";
  const size = record ? 84 : screen.step === "ready" && page === 1 ? 136 : screen.step === "ready" && page === 0 ? 80 : screen.step === "wrap" && page === 0 ? 80 : 56;
  return (
    <LessonSurface
      title={screen.title}
      onBack={onBack}
      progress={pages > 1 ? { index: page + 1, total: pages } : undefined}
      air={record ? "plain" : screen.step === "ready" && page === 1 ? "roomy" : "standard"}
      footer={<LessonContinue disabled={!ready} onClick={onNext} />}
      decoration={<Doodle name={art} size={size} bottom={record ? 78 : 100} />}
    >
      <div data-task-screen="delivery" data-delivery-step={screen.step} data-order-page={page + 1}>
        {children}
      </div>
    </LessonSurface>
  );
}
