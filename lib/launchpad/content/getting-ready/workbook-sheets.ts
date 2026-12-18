import { activeSurface } from "@/lib/launchpad/content/venture-labels";
import type { LaunchpadAnswers } from "@/lib/launchpad/content/answers";
import { agreeJobOf, deliverJobOf, fieldsOf, findCustomersOf, polishServiceOf, practiceRunOf, selectionOf, wrapJobOf } from "@/lib/launchpad/content/answers";
import {
  AFTER_HOW,
  AGREE_SECTION_IDS,
  BEFORE_HOW,
  CHANNELS,
  FEEDBACK_HOW,
  FIND_CUSTOMERS_KEY,
  AGREE_JOB_KEY,
  DELIVER_JOB_KEY,
  WRAP_JOB_KEY,
  PRACTICE_RUN_KEY,
  POLISH_SERVICE_KEY,
  PAYMENT_HOW,
  POLISH_QUESTIONS,
  PRACTICE_WHEN,
  PRACTICE_WHO,
  agreeTitles,
  feedbackWrap,
  howClause,
  joinHow,
  type PolishRow,
} from "@/lib/launchpad/content/getting-ready/copy";
import { activeAgreeTitle, activeDeliverBefore, activeFeedbackLead } from "@/lib/launchpad/content/venture-labels";
import type { ScriptedBlock, ScriptedPart, ScriptedSheet } from "@/lib/launchpad/content/scripted-sheet";
import type { LaunchpadSilver } from "@/lib/launchpad/content/types";

const NOT_YET = "Not answered yet";

/** "I will do " + picks + " for them." The closing stays after {picks} in the payload. */
function practiceServiceParts(lead: string, service: string | null, templates: boolean): ScriptedPart[] {
  const [before = "", after = ""] = lead.split("{picks}");
  return [before, service || templates ? { value: service } : NOT_YET, after];
}

function slot(text: string | null, templates: boolean): ScriptedBlock {
  if (text) return { kind: "paragraph", parts: [{ value: text }] };
  return templates ? { kind: "paragraph", parts: [{ value: null }] } : { kind: "paragraph", parts: [NOT_YET] };
}

/** The three Getting Ready workbook sheets. Copy and answer keys live here; the page component does not. */
export function gettingReadyWorkbookSheets(
  answers: LaunchpadAnswers | undefined,
  serviceLabel: string,
  templates: boolean,
  practiceLead: string = activeSurface().workbook.practiceServiceLead,
  silver?: LaunchpadSilver,
): readonly ScriptedSheet[] {
  const find = findCustomersOf(answers, FIND_CUSTOMERS_KEY);
  const agree = agreeJobOf(answers, AGREE_JOB_KEY);
  const deliver = deliverJobOf(answers, DELIVER_JOB_KEY);
  const wrap = wrapJobOf(answers, WRAP_JOB_KEY);
  const practice = practiceRunOf(answers, PRACTICE_RUN_KEY);
  const polish = polishServiceOf(answers, POLISH_SERVICE_KEY);

  const channels = (find?.channels ?? []).flatMap((id) => {
    const label = CHANNELS.find((row) => row.id === id)?.label;
    return label ? [label] : [];
  });
  // TEST COPY: titles come from the active payload's agree-the-job sections (dog constants only as the fallback).
  const titles = agreeTitles(AGREE_SECTION_IDS.filter((id) => agree?.understood[id])).map((title, i) => {
    const id = AGREE_SECTION_IDS.filter((id) => agree?.understood[id])[i];
    return (id && activeAgreeTitle(id)) || title;
  });
  const before = deliver ? howClause([deliver.beforeHow], BEFORE_HOW) : undefined;
  const after = deliver ? AFTER_HOW.find((row) => row.id === deliver.afterHow)?.sentence : undefined;
  const payment = joinHow(wrap?.paymentHow ?? [], PAYMENT_HOW);
  const feedback = howClause(wrap?.feedbackHow ?? [], FEEDBACK_HOW);
  const who = practice ? PRACTICE_WHO.find((row) => row.id === practice.who)?.label ?? practice.who : null;
  const when = practice ? PRACTICE_WHEN.find((row) => row.id === practice.when)?.label ?? practice.when : null;
  const service = serviceLabel.trim() ? serviceLabel.trim().charAt(0).toLowerCase() + serviceLabel.trim().slice(1) : null;
  const notes = polish
    ? feedbackWrap(
        POLISH_QUESTIONS.map((q): PolishRow => ({
          id: q.id,
          result: polish.rows[q.id]?.result ?? "good",
          suggestion: polish.rows[q.id]?.suggestion,
        })),
        activeSurface().list.comma,
        activeSurface().list.and,
      )
    : null;

  const findBlocks: ScriptedBlock[] = [
    { kind: "section", text: "Getting Ready" },
    { kind: "sub", text: "How I'll find customers" },
  ];
  if (channels.length) findBlocks.push({ kind: "list", items: channels });
  else findBlocks.push(slot(null, templates));
  if (find?.channelsExtra?.trim()) findBlocks.push({ kind: "paragraph", parts: ["Also: ", { value: find.channelsExtra.trim() }] });
  const hasDeliver = !silver || silver.bronzes.some((b) => b.id === "l3-s1-b3");
  findBlocks.push({ kind: "sub", text: hasDeliver ? "What I'll agree before a job" : "What I'll agree before an order" });
  if (titles.length) findBlocks.push({ kind: "list", items: titles });
  else if (templates) findBlocks.push({ kind: "paragraph", parts: [{ value: null }] });

  const deliverBlocks: ScriptedBlock[] = [
    ...(hasDeliver ? [
      { kind: "section" as const, text: "How I'll deliver the job" },
      { kind: "sub" as const, text: "One day before the job" },
      { kind: "paragraph" as const, parts: [activeDeliverBefore() ?? "", before || templates ? { value: before ?? null } : NOT_YET, "."] },
      { kind: "sub" as const, text: "Straight after I've delivered the service" },
      { kind: "paragraph" as const, parts: ["I will show proof by sending ", after || templates ? { value: after ?? null } : NOT_YET, "."] },
    ] : []),
    { kind: "section", text: hasDeliver ? "How I'll wrap up a job" : "How I'll wrap up a sale" },
    { kind: "sub", text: "Taking payment" },
    { kind: "paragraph", parts: ["I will collect payment by ", payment || templates ? { value: payment || null } : NOT_YET, "."] },
    { kind: "sub", text: "Getting feedback" },
    { kind: "paragraph", parts: [activeFeedbackLead() ?? "", feedback || templates ? { value: feedback || null } : NOT_YET, "."] },
  ];

  const practiceBlocks: ScriptedBlock[] = [
    { kind: "section", text: "Your practice run" },
    { kind: "paragraph", parts: ["I will do a practice run for ", who || templates ? { value: who } : NOT_YET, "."] },
    { kind: "paragraph", parts: practiceServiceParts(practiceLead, service, templates) },
    { kind: "paragraph", parts: ["I will do it ", when || templates ? { value: when } : NOT_YET, "."] },
    { kind: "section", text: "Feedback from my trial run" },
  ];
  if (notes) {
    for (const note of notes.notes) practiceBlocks.push({ kind: "paragraph", parts: [note.question, " ", { value: note.note }] });
    if (notes.happyLead && notes.happy) {
      practiceBlocks.push({ kind: "paragraph", parts: [notes.happyLead] });
      practiceBlocks.push({ kind: "paragraph", parts: [{ value: notes.happy }, "."] });
    }
  } else if (templates) {
    practiceBlocks.push({ kind: "paragraph", parts: [{ value: null }] });
  }

  const hasProductM3 = !!silver?.bronzes.some((b) => b.id === "l3-s3-b0" || b.id === "l3-s3-b3");
  const sheets: ScriptedSheet[] = [
    { id: "ready-a", blocks: findBlocks, largeScribble: "kit" },
    { id: "ready-b", blocks: deliverBlocks },
  ];

  if (hasProductM3) {
    const optionLabel = (screenId: string, id: string): string => {
      for (const b of silver?.bronzes ?? [])
        for (const t of b.tasks)
          for (const sc of t.screens) {
            if (sc.id === screenId && sc.type === "choice-capture") return sc.options.find((o) => o.id === id)?.label ?? id;
            if (sc.id === screenId && sc.type === "short-text") {
              for (const f of sc.fields) {
                const hit = f.options?.find((o) => o.id === id);
                if (hit) return hit.label;
              }
            }
          }
      return id;
    };

    const designPicks = (selectionOf(answers, "l3-product-designs")?.selected ?? []).map((id) => optionLabel("l3-s3-b0-t1-s1", id));
    const designPlan = fieldsOf(answers, "l3-product-design-plan");
    const f1 = designPlan?.values.feature1 != null ? optionLabel("l3-s3-b0-t1-s2", String(designPlan.values.feature1)) : null;
    const f2 = designPlan?.values.feature2 != null ? optionLabel("l3-s3-b0-t1-s2", String(designPlan.values.feature2)) : null;
    const detail = designPlan?.values.detail != null ? String(designPlan.values.detail).trim() || null : null;

    const designBlocks: ScriptedBlock[] = [
      { kind: "section", text: "My product design" },
      { kind: "sub", text: "Designs I'll try first" },
      designPicks.length ? { kind: "list", items: designPicks } : slot(null, templates),
      { kind: "sub", text: "My design plan" },
      f1 || f2 || detail || templates
        ? {
            kind: "paragraph",
            parts: [
              "My first designs will feature ",
              f1 || templates ? { value: f1 } : NOT_YET,
              " and ",
              f2 || templates ? { value: f2 } : NOT_YET,
              ". In my practice run, I want to test ",
              detail || templates ? { value: detail } : NOT_YET,
              ".",
            ],
          }
        : slot(null, templates),
    ];
    sheets.push({ id: "ready-c", blocks: [...designBlocks, ...practiceBlocks], compact: true });

    const batchPlan = fieldsOf(answers, "l3-product-batch-plan");
    const batchSize = batchPlan?.values.batchSize != null ? String(batchPlan.values.batchSize) || null : null;
    const batchMethod = batchPlan?.values.batchMethod != null ? optionLabel("l3-s3-b3-t1-s1", String(batchPlan.values.batchMethod)) : null;
    const qualityPicks = (selectionOf(answers, "l3-product-quality")?.selected ?? []).map((id) => optionLabel("l3-s3-b3-t1-s2", id));
    const packagingPicks = (selectionOf(answers, "l3-product-packaging")?.selected ?? []).map((id) => optionLabel("l3-s3-b3-t1-s3", id));

    const batchBlocks: ScriptedBlock[] = [
      { kind: "section", text: "My first batch" },
      { kind: "sub", text: "Batch plan" },
      batchSize || batchMethod || templates
        ? {
            kind: "paragraph",
            parts: [
              "For my first batch, I will make ",
              batchSize || templates ? { value: batchSize } : NOT_YET,
              " pieces. I will make each one from ",
              batchMethod || templates ? { value: batchMethod } : NOT_YET,
              ".",
            ],
          }
        : slot(null, templates),
      { kind: "sub", text: "My quality checklist" },
      qualityPicks.length ? { kind: "list", items: qualityPicks } : slot(null, templates),
      { kind: "sub", text: "My packaging" },
      packagingPicks.length ? { kind: "list", items: packagingPicks } : slot(null, templates),
    ];
    sheets.push({ id: "ready-d", blocks: batchBlocks, compact: true });
    return sheets;
  }

  sheets.push({ id: "ready-c", blocks: practiceBlocks, compact: true });
  return sheets;
}
