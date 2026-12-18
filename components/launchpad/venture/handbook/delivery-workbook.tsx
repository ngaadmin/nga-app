"use client";

import type { LaunchpadSilver } from "@/lib/launchpad/content/types";
import { fieldsOf, getReadyOf, recordJobOf, selectionOf, wrapUpJobOf } from "@/lib/launchpad/content/answers";
import { useSurfaceCopy } from "@/components/launchpad/venture/surface-copy";
import { deliveryLookups, joinWords, keptAmount, moneyText } from "@/lib/launchpad/content/delivery/logic";
import { useLaunchpadAnswers } from "@/components/launchpad/venture/identity/answers-context";
import { AccentLabel } from "@/components/launchpad/venture/handbook/paper-art";
import { LargeScribble, type ScribbleName } from "@/components/launchpad/venture/handbook/scribble-mark";

const BODY = "mb-3 font-sans text-[18px] font-normal leading-[26px] text-[#19347D]";
const TIGHT = "mb-2 font-sans text-[18px] font-normal leading-[26px] text-[#19347D]";
const PICK = "font-semibold text-[#0CC1E0]";

function Line({ before, pick, after, className = BODY }: { before: string; pick?: string; after?: string; className?: string }) {
  return (
    <p className={className}>
      {before}
      {pick ? <span className={PICK}>{pick}</span> : null}
      {after}
    </p>
  );
}

function labelOf(options: readonly { id: string; label: string }[] | undefined, id: string | undefined): string {
  return options?.find((row) => row.id === id)?.label ?? "";
}

function scribbleName(name: string | undefined): ScribbleName {
  if (name === "motif" || name === "star" || name === "motif-pack" || name === "sparkle" || name === "heart" || name === "motif-long" || name === "coins" || name === "growth") return name;
  return "motif";
}

function screenOf(silver: LaunchpadSilver, step: "ready" | "wrap" | "record") {
  for (const bronze of silver.bronzes)
    for (const task of bronze.tasks)
      for (const screen of task.screens)
        if (screen.type === "delivery" && screen.step === step) return screen;
  return undefined;
}

export function DeliveryWorkbook({ silver, sheet }: { silver: LaunchpadSilver; sheet: string }) {
  const ctx = useLaunchpadAnswers();
  const s = useSurfaceCopy();
  if (sheet === "stall-plan") {
    const stallBronze = silver.bronzes.find((b) => b.id === "l5-s2-b0");
    const screens = stallBronze?.tasks.flatMap((t) => t.screens) ?? [];
    const listFrom = (answerKey: string) => {
      const sc = screens.find((item) => item.type === "choice-capture" && item.answerKey === answerKey);
      if (!sc || sc.type !== "choice-capture") return { label: "", items: [] as string[] };
      const selected = selectionOf(ctx?.answers, answerKey)?.selected ?? [];
      const items = selected.map((id) => sc.options.find((o) => o.id === id)?.label ?? id);
      return { label: sc.summaryLabel ?? sc.handbookLabel ?? sc.prompt, items };
    };
    const spot = listFrom("l5-selling-spot");
    const lock = listFrom("l5-lock-spot");
    const setup = listFrom("l5_stall_setup");
    const steps = listFrom("l5_stall_sale_steps");
    const pitchSc = screens.find((item) => item.type === "short-text" && item.answerKey === "l5_stall_pitch");
    const pitchSaved = fieldsOf(ctx?.answers, "l5_stall_pitch");
    const pitchText = pitchSc && pitchSc.type === "short-text" && pitchSaved
      ? pitchSc.parts.map((part) => {
          if (part.kind === "text") return part.text;
          if (part.kind === "field") {
            const raw = pitchSaved.values[part.field];
            const field = pitchSc.fields.find((f) => f.name === part.field);
            const opt = field?.options?.find((o) => o.id === String(raw));
            return opt?.label ?? (raw != null ? String(raw) : "");
          }
          return "";
        }).join("")
      : "";
    return (
      <div data-delivery-workbook="stall-plan">
        <AccentLabel as="h2">{stallBronze?.title ?? silver.title}</AccentLabel>
        {[spot, lock, setup].map((block, idx) => block.label ? (
          <div key={idx} className="mb-3">
            <p className={TIGHT}>
              <span className="font-semibold">{block.label}: </span>
              {block.items.length ? <span className={PICK}>{block.items.join(s.list.comma)}</span> : s.chrome.notAnswered}
            </p>
          </div>
        ) : null)}
        {pitchSc && pitchSc.type === "short-text" ? (
          <div className="mb-3">
            <p className={TIGHT}>
              <span className="font-semibold">{pitchSc.handbookLabel ?? pitchSc.prompt}: </span>
              {pitchText ? <span className={PICK}>{pitchText}</span> : s.chrome.notAnswered}
            </p>
          </div>
        ) : null}
        {steps.label ? (
          <div className="mb-3">
            <p className={TIGHT}>
              <span className="font-semibold">{steps.label}: </span>
              {steps.items.length ? <span className={PICK}>{steps.items.join(s.list.comma)}</span> : s.chrome.notAnswered}
            </p>
          </div>
        ) : null}
      </div>
    );
  }
  const step = sheet === "ready-before" ? "ready" : sheet === "ready-after" ? "wrap" : "record";
  const screen = screenOf(silver, step) ?? silver.bronzes.flatMap((bronze) => bronze.tasks.flatMap((task) => task.screens)).find((item) => item.type === "delivery" && item.step === step);
  if (!screen || screen.type !== "delivery") return null;
  const lookups = deliveryLookups(screen, ctx?.floors ?? [], ctx?.answers);
  if (sheet === "ready-before" && screen.ready) {
    const copy = screen.ready;
    const saved = getReadyOf(ctx?.answers, screen.answerKey);
    const gear = lookups.gear.length ? `${copy.packTitle}${copy.packSep}${joinWords(lookups.gear, screen.joinWord)}${copy.packAfter}` : copy.packEmpty;
    return (
      <div data-delivery-workbook="ready-before">
        <AccentLabel as="h2">{screen.playbackTitle}</AccentLabel>
        {screen.deliverFrom ? <Line className={TIGHT} before={copy.remindBefore} pick={lookups.remind} after={copy.remindAfter} /> : <Line className={TIGHT} before={copy.travelBefore} pick={labelOf(copy.travelOptions, saved?.travelHow)} after={copy.travelAfter} />}
        <Line className={TIGHT} before={copy.aboutBefore} pick={labelOf(copy.aboutOptions, saved?.remindAbout)} after={copy.aboutAfter} />
        {screen.deliverFrom ? <Line className={TIGHT} before={copy.travelBefore} pick={labelOf(copy.travelOptions, saved?.travelHow)} after={copy.travelAfter} /> : null}
        {copy.hideLeave ? null : <Line className={TIGHT} before={copy.leaveBefore} pick={labelOf(copy.leaveOptions, saved?.leaveEarly)} after={copy.leaveAfter} />}
        <Line className={TIGHT} before={copy.packBefore} pick={labelOf(copy.packOptions, saved?.packWhen)} after={copy.packAfter} />
        <p className={TIGHT}>{gear}</p>
      </div>
    );
  }
  if (sheet === "ready-after" && screen.wrap) {
    const copy = screen.wrap;
    const saved = wrapUpJobOf(ctx?.answers, screen.answerKey);
    return (
      <div data-delivery-workbook="ready-after">
        <AccentLabel as="h2">{screen.playbackTitle}</AccentLabel>
        {copy.hideProof || !screen.deliverFrom ? null : <Line className={TIGHT} before={copy.proofBefore} pick={lookups.proof} after={copy.proofAfter} />}
        <Line className={TIGHT} before={copy.paymentBefore} pick={lookups.payment} after={copy.paymentAfter} />
        <Line className={TIGHT} before={copy.askPayBefore} pick={labelOf(copy.askPayOptions, saved?.paymentWhen)} after={copy.askPayAfter} />
        <Line className={TIGHT} before={copy.feedbackLines?.length && lookups.feedback ? "" : copy.feedbackBefore} pick={lookups.feedback} after={copy.feedbackLines?.length && lookups.feedback ? "" : copy.feedbackAfter} />
        <Line className={TIGHT} before={copy.askBefore} pick={labelOf(copy.askOptions, saved?.feedbackQuestion)} after={copy.askAfter} />
        {copy.trackerLine ? <p className={TIGHT}>{copy.trackerLine}</p> : null}
        <Line className={TIGHT} before={copy.whenBefore} pick={labelOf(copy.whenOptions, saved?.trackerWhen)} after={copy.whenAfter} />
      </div>
    );
  }
  if (sheet === "job-record" && screen.record) {
    const copy = screen.record;
    const saved = recordJobOf(ctx?.answers, screen.answerKey);
    return (
      <div data-delivery-workbook="job-record">
        <AccentLabel as="h2">{screen.playbackTitle}</AccentLabel>
        {(saved?.jobs ?? []).map((job, index) => {
          const name = lookups.services.find((row) => row.id === job.serviceId)?.label ?? job.serviceId;
          const cost = lookups.costFor(job.serviceId) ?? 0;
          const kept = keptAmount(job.paid, cost);
          return (
            <p key={`${job.serviceId}-${index}`} className={BODY}>
              <span className="font-semibold">{name}</span>
              {copy.serviceSuffix}
              {copy.paidLead}
              <span className={PICK}>{moneyText(job.paid)}</span>
              {copy.costLead}
              <span className={PICK}>{moneyText(cost)}</span>
              {copy.keptLead}
              <span className={PICK}>{moneyText(kept)}</span>
              {copy.lineAfter}
            </p>
          );
        })}
        <p className={BODY}>{copy.trackerLine}</p>
        <LargeScribble name={scribbleName(screen.doodles[2])} />
      </div>
    );
  }
  return null;
}
