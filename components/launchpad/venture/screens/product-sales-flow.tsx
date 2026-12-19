"use client";

import { useEffect, useState } from "react";
import type { LaunchpadFloor, LaunchpadProductSalesScreen } from "@/lib/launchpad/content/types";
import {
  fieldsOf,
  productCashCheckOf,
  productSalesLogOf,
  productStockTakeOf,
  salesLogPaymentMethod,
  salesLogSplit,
  selectionAnswer,
  selectionOf,
  type LaunchpadAnswer,
  type LaunchpadAnswers,
} from "@/lib/launchpad/content/answers";
import { moneyText } from "@/lib/launchpad/content/delivery/logic";
import { salesLogTotals, totalRevenueOf } from "@/lib/launchpad/content/product-sales/revenue";
import { chosenServices } from "@/lib/launchpad/content/know-your-cost/logic";
import {
  computeProductProfit,
  computeProductProfitWithOverrides,
  PRODUCT_SUPPLY_COSTS_KEY,
  kitRestockSupplyGroups,
  restockSupplyOptionsWithLogged,
  unknownRestockProducts,
} from "@/lib/launchpad/content/product-sales/profit";
import { FREDOKA_CLASS } from "@/components/launchpad/venture/identity/identity-fonts";
import { Chip } from "@/components/launchpad/venture/screens/lesson-controls";
import {
  BronzeFirstLead,
  LESSON_BODY,
  LESSON_HINT,
  LessonContinue,
  LessonSurface,
} from "@/components/launchpad/venture/screens/screen-ui";

const EDIT_SALES_LOG_FLAG = "lp-venture-test:edit-sales-log";

const QUESTION_CLASS = `${FREDOKA_CLASS} text-[21px] font-semibold leading-[28px] text-[#0CC1E0]`;
const LABEL_CLASS = `mb-1 block ${FREDOKA_CLASS} text-[18px] font-semibold leading-[24px] text-[#19347D]`;
const INPUT_CLASS =
  "w-full rounded-xl border-[1.5px] border-[#D5DAE3] bg-white px-3 py-2 font-sans text-[18px] leading-[25px] text-[#19347D] outline-none focus:border-[#0CC1E0] placeholder:text-[16px] placeholder:text-[#8A94A8]";
/** Pitch dropdown that sits inline in its sentence, with any trailing punctuation right beside it. */
const PITCH_SELECT_CLASS =
  "my-1 block w-auto min-w-0 max-w-full flex-1 rounded-xl border-[1.5px] border-[#0CC1E0] bg-[#F2FBFD] px-3 py-2 font-sans text-[18px] font-semibold leading-[25px] text-[#19347D] outline-none";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Joins pitch pieces, adding a missing space between words (payload connectors carry no edge spaces). */
export function assemblePitch(parts: readonly string[]): string {
  let out = "";
  for (const part of parts) {
    if (!part) continue;
    if (out && !/\s$/.test(out) && !/^[\s.,!?;:]/.test(part)) out += " ";
    out += part;
  }
  return out.replace(/\s+/g, " ").trim();
}

/** Digital share (0..1) of one row's total paid, as a slider position. */
export function splitFromShare(totalPaid: number, digitalShare: number): { cashPaid: number; digitalPaid: number } {
  const total = round2(Math.max(0, totalPaid));
  if (total <= 0) return { cashPaid: 0, digitalPaid: 0 };
  const share = Math.min(1, Math.max(0, digitalShare));
  const whole = Number.isInteger(total);
  const digital = Math.min(total, Math.max(0, whole ? Math.round(share * total) : round2(share * total)));
  return { cashPaid: round2(total - digital), digitalPaid: digital };
}

/** A connector like ". Every item is" -> trailing "." for the line before, and "Every item is" to lead the next. */
export function splitLeadingStop(text: string): { stop: string; rest: string } {
  const m = /^\s*\.\s*(.*)$/.exec(text);
  if (!m) return { stop: "", rest: text.trim() };
  return { stop: ".", rest: (m[1] ?? "").trim() };
}

function parseNonNeg(raw: string, max: number): number | null {
  const cleaned = raw.trim().replace(/^\$/, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  return Math.round(n * 100) / 100;
}

function parseNonNegInt(raw: string, max: number): number | null {
  const cleaned = raw.trim();
  if (!cleaned || !/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  return n;
}

export function ProductSalesFlow({
  screen,
  answers,
  floors = [],
  onExit,
  onFinish,
  onSaveAnswer,
  onOpenBronze,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  floors?: readonly LaunchpadFloor[];
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
  /** Saves an answer under its own key without finishing the task (See your profit supply cost edits). */
  onSaveAnswer?: (answerKey: string, answer: LaunchpadAnswer) => void;
  /** Opens another bronze in the same silver by id (kept for callers that jump between bronzes). */
  onOpenBronze?: (bronzeId: string) => void;
}) {
  switch (screen.step) {
    case "checklist-pick":
      return <ChecklistPickStep screen={screen} answers={answers} onExit={onExit} onFinish={onFinish} />;
    case "pitch-builder":
      return <PitchBuilderStep screen={screen} answers={answers} onExit={onExit} onFinish={onFinish} />;
    case "pitch-playback":
      return <PitchPlaybackStep screen={screen} answers={answers} onExit={onExit} onFinish={onFinish} />;
    case "send-off-checkin":
      return <SendOffCheckInStep screen={screen} answers={answers} onExit={onExit} onFinish={onFinish} />;
    case "feedback-notes":
      return <FeedbackNotesStep screen={screen} answers={answers} onExit={onExit} onFinish={onFinish} />;
    case "sales-log":
      return <SalesLogStep screen={screen} answers={answers} floors={floors} onExit={onExit} onFinish={onFinish} />;
    case "stock-take":
      return <StockTakeStep screen={screen} answers={answers} floors={floors} onExit={onExit} onFinish={onFinish} />;
    case "cash-check":
      return <CashCheckStep screen={screen} answers={answers} floors={floors} onExit={onExit} onFinish={onFinish} onOpenBronze={onOpenBronze} />;
    case "profit-summary":
      return (
        <ProfitSummaryStep
          screen={screen}
          answers={answers}
          floors={floors}
          onExit={onExit}
          onFinish={onFinish}
          onSaveAnswer={onSaveAnswer}
        />
      );
  }
}

function ChecklistPickStep({
  screen,
  answers,
  onExit,
  onFinish,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  const options = screen.options ?? [];
  const perPage = Math.max(1, screen.perPage ?? options.length);
  const pages: (typeof options)[] = [];
  for (let i = 0; i < options.length; i += perPage) pages.push(options.slice(i, i + perPage));
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string[]>(() => [...(selectionOf(answers, screen.answerKey)?.selected ?? [])]);
  const mode = screen.mode ?? "multi";
  const toggle = (id: string) => {
    setSelected((prev) => (mode === "single" ? [id] : prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const isLast = page >= pages.length - 1;
  const ready = !isLast || selected.length > 0;
  const next = () => {
    if (!isLast) {
      setPage((p) => p + 1);
      return;
    }
    if (selected.length === 0) return;
    onFinish(selectionAnswer(selected));
  };
  const back = () => (page > 0 ? setPage((p) => p - 1) : onExit());
  return (
    <LessonSurface
      title={screen.title}
      onBack={back}
      progress={pages.length > 1 ? { index: page + 1, total: pages.length } : undefined}
      footer={<LessonContinue disabled={!ready} onClick={next} />}
    >
      <div data-task-screen="product-sales" data-product-step="checklist-pick" data-order-page={page + 1}>
        <BronzeFirstLead flush tight question={screen.question} context={page === 0 ? screen.lead : undefined} />
        <div className="mt-1">
          {(pages[page] ?? []).map((opt) => (
            <Chip key={opt.id} variant="lined" selected={selected.includes(opt.id)} label={opt.label} onClick={() => toggle(opt.id)} />
          ))}
        </div>
      </div>
    </LessonSurface>
  );
}

function PitchSelect({
  label,
  value,
  emptyLabel,
  options,
  trailing,
  onChange,
}: {
  label: string;
  value: string;
  emptyLabel: string;
  options: readonly { id: string; label: string }[];
  trailing: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={PITCH_SELECT_CLASS}>
        <option value="">{emptyLabel}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
      {trailing ? (
        <span aria-hidden="true" className={`${LESSON_BODY} flex-none`}>
          {trailing}
        </span>
      ) : null}
    </div>
  );
}

function PitchBuilderStep({
  screen,
  answers,
  onExit,
  onFinish,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  const pitch = screen.pitch;
  const saved = fieldsOf(answers, screen.answerKey)?.values;
  const [blank2, setBlank2] = useState<string>(() => (typeof saved?.blank2 === "string" ? saved.blank2 : ""));
  const [blank3, setBlank3] = useState<string>(() => (typeof saved?.blank3 === "string" ? saved.blank3 : ""));
  const [blank4, setBlank4] = useState<string>(() => (typeof saved?.blank4 === "string" ? saved.blank4 : ""));
  if (!pitch) return null;
  const b2Text = pitch.blank2Options.find((o) => o.id === blank2)?.label ?? "";
  const b3Text = pitch.blank3Options.find((o) => o.id === blank3)?.label ?? "";
  const b4Text = pitch.blank4Options.find((o) => o.id === blank4)?.label ?? "";
  const after2 = splitLeadingStop(pitch.after2);
  const after3 = splitLeadingStop(pitch.after3);
  const ready = Boolean(b2Text && b3Text && b4Text);
  const finish = () => {
    if (!ready) return;
    const assembled = assemblePitch([pitch.before1, pitch.defaultProduct, pitch.after1, b2Text, pitch.after2, b3Text, pitch.after3, b4Text]);
    onFinish({
      kind: "fields",
      version: 1,
      values: { blank1: pitch.defaultProduct, blank2, blank3, blank4, pitch: assembled },
    });
  };
  return (
    <LessonSurface title={screen.title} onBack={onExit} footer={<LessonContinue disabled={!ready} onClick={finish} />}>
      <div data-task-screen="product-sales" data-product-step="pitch-builder">
        <BronzeFirstLead flush tight question={screen.question} guidance={screen.lead} />
        <div className="mt-2 rounded-2xl border border-[#DCE5F0] bg-white p-3.5">
          <p className={LESSON_BODY}>
            {pitch.before1}
            <strong className="font-semibold text-[#0CC1E0]">{pitch.defaultProduct}</strong>
            {pitch.after1}
          </p>
          <PitchSelect
            label={pitch.blank2Label}
            value={blank2}
            emptyLabel={pitch.emptyLabel}
            options={pitch.blank2Options}
            trailing={after2.stop}
            onChange={setBlank2}
          />
          {after2.rest ? <p className={LESSON_BODY}>{after2.rest}</p> : null}
          <PitchSelect
            label={pitch.blank3Label}
            value={blank3}
            emptyLabel={pitch.emptyLabel}
            options={pitch.blank3Options}
            trailing={after3.stop}
            onChange={setBlank3}
          />
          {after3.rest ? <p className={LESSON_BODY}>{after3.rest}</p> : null}
          <PitchSelect
            label={pitch.blank4Label}
            value={blank4}
            emptyLabel={pitch.emptyLabel}
            options={pitch.blank4Options}
            trailing=""
            onChange={setBlank4}
          />
        </div>
      </div>
    </LessonSurface>
  );
}

function PitchPlaybackStep({
  screen,
  answers,
  onExit,
  onFinish,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  const cfg = screen.pitchPlayback;
  if (!cfg) return null;
  const savedPitch = fieldsOf(answers, cfg.pitchFrom)?.values?.pitch;
  const pitchText = typeof savedPitch === "string" && savedPitch.trim() ? savedPitch.trim() : "";
  const finish = () => {
    onFinish({ kind: "fields", version: 1, values: { practiced: "yes" } });
  };
  return (
    <LessonSurface title={screen.title} onBack={onExit} footer={<LessonContinue disabled={false} onClick={finish} />}>
      <div data-task-screen="product-sales" data-product-step="pitch-playback">
        <BronzeFirstLead flush tight question={screen.question} guidance={screen.lead} />
        <div className="mt-2 rounded-2xl border-2 border-[#0CC1E0] bg-[#F2FBFD] p-4">
          <p className="font-sans text-[18px] font-semibold leading-[26px] text-[#19347D]">
            {pitchText || cfg.emptyFallback}
          </p>
        </div>
        <p className={"mt-4 " + LESSON_BODY}>{cfg.deliveryText}</p>
      </div>
    </LessonSurface>
  );
}

function SendOffCheckInStep({
  screen,
  answers,
  onExit,
  onFinish,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  const sendOff = screen.sendOff;
  const checkIn = screen.checkIn;
  const saved = selectionOf(answers, screen.answerKey)?.selected[0] ?? "";
  // Always open on Section 1 of 2 (the send-off); a saved check-in only pre-selects its pick on Section 2.
  const [page, setPage] = useState<number>(0);
  const [pick, setPick] = useState<string>(saved);
  if (!sendOff || !checkIn) return null;
  const back = () => (page > 0 ? setPage(0) : onExit());
  const next = () => {
    if (page === 0) {
      setPage(1);
      return;
    }
    if (!pick) return;
    onFinish(selectionAnswer([pick]));
  };
  return (
    <LessonSurface
      title={page === 0 ? sendOff.title : checkIn.title}
      onBack={back}
      progress={{ index: page + 1, total: 2 }}
      footer={
        page === 0 ? (
          <LessonContinue onClick={next}>{sendOff.buttonLabel}</LessonContinue>
        ) : (
          <LessonContinue disabled={!pick} onClick={next} />
        )
      }
    >
      <div data-task-screen="product-sales" data-product-step="send-off-checkin" data-order-page={page + 1}>
        {page === 0 ? (
          <div className="mt-2 space-y-4">
            <p className={LESSON_BODY}>{sendOff.lead}</p>
            <p className={LESSON_HINT}>{sendOff.helper}</p>
          </div>
        ) : (
          <>
            <h2 className={`mb-3 ${QUESTION_CLASS}`}>{checkIn.prompt}</h2>
            <div>
              {checkIn.options.map((opt) => (
                <Chip key={opt.id} variant="lined" selected={pick === opt.id} label={opt.label} onClick={() => setPick(opt.id)} />
              ))}
            </div>
          </>
        )}
      </div>
    </LessonSurface>
  );
}

function FeedbackNotesStep({
  screen,
  answers,
  onExit,
  onFinish,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  const fields = screen.feedbackFields ?? [];
  const saved = fieldsOf(answers, screen.answerKey)?.values;
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of fields) init[f.id] = typeof saved?.[f.id] === "string" ? String(saved[f.id]) : "";
    return init;
  });
  const ready = fields.some((f) => (values[f.id] ?? "").trim().length > 0);
  const finish = () => {
    if (!ready) return;
    onFinish({ kind: "fields", version: 1, values });
  };
  return (
    <LessonSurface title={screen.title} onBack={onExit} footer={<LessonContinue disabled={!ready} onClick={finish} />}>
      <div data-task-screen="product-sales" data-product-step="feedback-notes">
        <BronzeFirstLead flush tight question={screen.question} guidance={screen.lead} />
        <div className="mt-2 space-y-3">
          {fields.map((f) => (
            <div key={f.id}>
              <label htmlFor={`${screen.id}-${f.id}`} className={LABEL_CLASS}>
                {f.label}
              </label>
              <input
                id={`${screen.id}-${f.id}`}
                type="text"
                value={values[f.id] ?? ""}
                placeholder={f.placeholder}
                onChange={(e) => setValues((prev) => ({ ...prev, [f.id]: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
          ))}
        </div>
      </div>
    </LessonSurface>
  );
}

type DraftSaleRow = { product: string; qty: string; totalPaid: string; digitalShare: number };

const SLIDER_STEPS = 100;

function SalesLogStep({
  screen,
  answers,
  floors,
  onExit,
  onFinish,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  floors: readonly LaunchpadFloor[];
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(EDIT_SALES_LOG_FLAG) !== "1") return;
      window.sessionStorage.removeItem(EDIT_SALES_LOG_FLAG);
    } catch {
      return;
    }
    const input = document.querySelector<HTMLInputElement>("#ps-sale-paid");
    if (!input) return;
    input.scrollIntoView({ block: "nearest" });
    input.focus({ preventScroll: true });
    input.select();
  }, []);
  const cfg = screen.salesLog;
  const saved = productSalesLogOf(answers, screen.answerKey);
  const planned = cfg?.productsFrom ? chosenServices(floors, answers, cfg.productsFrom).map((s) => s.label.trim()).filter(Boolean) : [];
  const [rows, setRows] = useState<DraftSaleRow[]>(() => {
    if (saved?.rows.length) {
      return saved.rows.map((r) => {
        const split = salesLogSplit(r);
        return {
          product: r.product,
          qty: String(r.qty),
          totalPaid: String(r.totalPaid),
          digitalShare: r.totalPaid > 0 ? split.digitalPaid / r.totalPaid : 0,
        };
      });
    }
    if (planned.length) return planned.map((product) => ({ product, qty: "", totalPaid: "", digitalShare: 0 }));
    return [{ product: "", qty: "", totalPaid: "", digitalShare: 0 }];
  });
  const [at, setAt] = useState(0);
  if (!cfg) return null;
  const row = rows[at] ?? rows[0]!;
  const update = (next: DraftSaleRow) => setRows((list) => list.map((r, i) => (i === at ? next : r)));
  const rowValid = (r: DraftSaleRow) =>
    Boolean(r.product.trim() && parseNonNegInt(r.qty, 9999) !== null && parseNonNeg(r.totalPaid, 99999) !== null);
  const ready = rows.every(rowValid);
  const total = round2(rows.reduce((sum, r) => sum + (parseNonNeg(r.totalPaid, 99999) ?? 0), 0));
  const paid = parseNonNeg(row.totalPaid, 99999) ?? 0;
  const split = splitFromShare(paid, row.digitalShare);
  const addRow = () => {
    setRows((list) => [...list, { product: "", qty: "", totalPaid: "", digitalShare: 0 }]);
    setAt(rows.length);
  };
  const removeRowAt = (index: number) => {
    if (rows.length <= 1) return;
    setRows((list) => list.filter((_, i) => i !== index));
    setAt((cur) => (index < cur ? cur - 1 : index === cur ? Math.max(0, index - 1) : cur));
  };
  const finish = () => {
    if (!ready) return;
    const parsed = rows.map((r) => {
      const amount = parseNonNeg(r.totalPaid, 99999) ?? 0;
      const parts = splitFromShare(amount, r.digitalShare);
      return {
        product: r.product.trim(),
        qty: parseNonNegInt(r.qty, 9999) ?? 0,
        totalPaid: amount,
        paymentMethod: salesLogPaymentMethod(amount, parts.cashPaid, parts.digitalPaid),
        cashPaid: parts.cashPaid,
        digitalPaid: parts.digitalPaid,
      };
    });
    onFinish({ kind: "product-sales-log", version: 1, rows: parsed, totalPaid: total });
  };
  const sliderValue = Math.round(Math.min(1, Math.max(0, row.digitalShare)) * SLIDER_STEPS);
  return (
    <LessonSurface title={screen.title} onBack={onExit} air="plain" footer={<LessonContinue disabled={!ready} onClick={finish} />}>
      <div data-task-screen="product-sales" data-product-step="sales-log">
        <BronzeFirstLead flush tight question={screen.question} guidance={screen.lead} />
        <div className="mb-2 flex flex-wrap items-center gap-2" data-sales-pill-bar="">
          {rows.map((r, i) => {
            const name = r.product.trim() || `${cfg.rowLabel} ${i + 1}`;
            const on = i === at;
            return (
              <span
                key={i}
                className={`inline-flex max-w-[170px] items-center rounded-full border ${on ? "border-[#0CC1E0] bg-[#F2FBFD] text-[#19347D]" : "border-[#D5DAE3] bg-white text-[#64748B]"}`}
              >
                <button
                  type="button"
                  onClick={() => setAt(i)}
                  aria-pressed={on}
                  className={`min-w-0 truncate py-0.5 pl-3 font-sans text-[16px] font-semibold ${rows.length > 1 ? "pr-1" : "pr-3"}`}
                >
                  {name}
                </button>
                {rows.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`${cfg.removeLabel} ${name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeRowAt(i);
                    }}
                    className="flex h-7 w-7 flex-none items-center justify-center rounded-full font-sans text-[18px] font-semibold leading-none text-[#8A94A8]"
                  >
                    <span aria-hidden="true">{"\u00d7"}</span>
                  </button>
                ) : null}
              </span>
            );
          })}
          <button type="button" onClick={addRow} className="ml-auto font-sans text-[16px] font-semibold text-[#0CC1E0]">
            {cfg.addAnotherLabel}
          </button>
        </div>
        <div className="space-y-2.5">
          <div>
            <label htmlFor="ps-sale-product" className={LABEL_CLASS}>{cfg.productLabel}</label>
            <input
              id="ps-sale-product"
              type="text"
              value={row.product}
              placeholder={cfg.productPlaceholder}
              onChange={(e) => update({ ...row, product: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ps-sale-qty" className={LABEL_CLASS}>{cfg.qtyLabel}</label>
              <input
                id="ps-sale-qty"
                inputMode="numeric"
                value={row.qty}
                placeholder={cfg.qtyPlaceholder}
                onChange={(e) => update({ ...row, qty: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="ps-sale-paid" className={LABEL_CLASS}>{cfg.paidLabel}</label>
              <div className="flex items-center rounded-xl border-[1.5px] border-[#D5DAE3] bg-white px-2.5">
                <span className="font-sans text-[18px] font-semibold text-[#19347D]" aria-hidden="true">{cfg.paidPrefix}</span>
                <input
                  id="ps-sale-paid"
                  inputMode="decimal"
                  value={row.totalPaid}
                  placeholder={cfg.paidPlaceholder}
                  onChange={(e) => update({ ...row, totalPaid: e.target.value })}
                  className="w-full min-w-0 bg-transparent py-2 pl-1 font-sans text-[18px] leading-[25px] text-[#19347D] outline-none placeholder:text-[16px] placeholder:text-[#8A94A8]"
                />
              </div>
            </div>
          </div>
          <div data-sales-split="">
            <div className="flex items-center justify-between gap-3">
              <span className={`${FREDOKA_CLASS} text-[18px] font-semibold leading-[24px] text-[#19347D]`} data-split-cash="">
                {cfg.cashLabel} {moneyText(split.cashPaid)}
              </span>
              <span className={`${FREDOKA_CLASS} text-[18px] font-semibold leading-[24px] text-[#19347D]`} data-split-digital="">
                {cfg.digitalLabel} {moneyText(split.digitalPaid)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={SLIDER_STEPS}
              step={1}
              value={sliderValue}
              aria-label={cfg.sliderLabel}
              aria-valuetext={`${cfg.cashLabel} ${moneyText(split.cashPaid)}, ${cfg.digitalLabel} ${moneyText(split.digitalPaid)}`}
              onChange={(e) => update({ ...row, digitalShare: Number(e.target.value) / SLIDER_STEPS })}
              className="mt-1 h-8 w-full cursor-pointer accent-[#0CC1E0]"
            />
          </div>
        </div>
        <div className="mt-3 border-t border-dashed border-[#F4D5A7] pt-2">
          <p className={`${FREDOKA_CLASS} text-[18px] font-semibold text-[#19347D]`}>
            {cfg.totalLabel} <span className="text-[#0CC1E0]">{moneyText(total)}</span>
          </p>
        </div>
        {screen.note ? <p className={`mt-1 ${LESSON_HINT}`}>{screen.note}</p> : null}
      </div>
    </LessonSurface>
  );
}

type DraftStockRow = { product: string; started: string; sold: number };

const stockKey = (name: string) => name.trim().toLowerCase();

function StockTakeStep({
  screen,
  answers,
  floors,
  onExit,
  onFinish,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  floors: readonly LaunchpadFloor[];
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
}) {
  const cfg = screen.stockTake;
  const saved = productStockTakeOf(answers, screen.answerKey);
  const baseSupplies = cfg ? restockSupplyOptionsWithLogged(floors, answers, { costsFrom: cfg.costsFrom, servicesFrom: cfg.servicesFrom, salesLogFrom: cfg.salesLogFrom }) : [];
  const [page, setPage] = useState(0);
  const salesLog = cfg?.salesLogFrom ? productSalesLogOf(answers, cfg.salesLogFrom) : undefined;
  const [rows, setRows] = useState<DraftStockRow[]>(() => {
    const savedStarted = new Map((saved?.rows ?? []).map((r) => [stockKey(r.product), String(r.started)]));
    if (salesLog?.rows.length) {
      const order: string[] = [];
      const soldBy = new Map<string, { product: string; sold: number }>();
      for (const r of salesLog.rows) {
        const key = stockKey(r.product);
        if (!key) continue;
        const cur = soldBy.get(key);
        if (cur) cur.sold += r.qty;
        else {
          soldBy.set(key, { product: r.product.trim(), sold: r.qty });
          order.push(key);
        }
      }
      const fromLog = order.map((key) => ({ product: soldBy.get(key)!.product, sold: soldBy.get(key)!.sold, started: savedStarted.get(key) ?? "" }));
      // Rows the learner added on an earlier stock take that were not in Log your sales (sold 0).
      const extras = (saved?.rows ?? [])
        .filter((r) => !soldBy.has(stockKey(r.product)))
        .map((r) => ({ product: r.product, sold: 0, started: String(r.started) }));
      if (fromLog.length) return [...fromLog, ...extras];
    }
    if (saved?.rows.length) return saved.rows.map((r) => ({ product: r.product, started: String(r.started), sold: r.sold }));
    const planned = cfg?.servicesFrom ? chosenServices(floors, answers, cfg.servicesFrom).map((x) => x.label.trim()).filter(Boolean) : [];
    if (planned.length) return planned.map((product) => ({ product, started: "", sold: 0 }));
    return [{ product: "", started: "", sold: 0 }];
  });
  const [at, setAt] = useState(0);
  const [topSeller, setTopSeller] = useState(saved?.topSeller ?? "");
  const [restock, setRestock] = useState(saved?.restock ?? "");
  const [pickedSupplies, setPickedSupplies] = useState<string[]>(() => {
    if (saved?.restockPicked?.length) return [...saved.restockPicked];
    if (saved?.restock && baseSupplies.length) {
      const parts = saved.restock.split(",").map((s) => s.trim()).filter(Boolean);
      return parts;
    }
    return [];
  });
  const [extraSupplies, setExtraSupplies] = useState<string[]>(() => {
    const baseLower = new Set(baseSupplies.map((s) => s.label.toLowerCase()));
    return (saved?.restockPicked ?? []).filter((lbl) => !baseLower.has(lbl.toLowerCase()));
  });
  const [addingSupply, setAddingSupply] = useState(false);
  const [draftSupply, setDraftSupply] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  if (!cfg) return null;
  const allSupplyLabels = [...baseSupplies.map((s) => s.label), ...extraSupplies];
  const useTickList = allSupplyLabels.length > 0;
  // Section 2 top seller dropdown: every product from Log your sales and stock take Section 1.
  const topSellerOptions: string[] = [];
  for (const name of [...(salesLog?.rows ?? []).map((r) => r.product), ...rows.map((r) => r.product), saved?.topSeller ?? ""]) {
    const clean = name.trim();
    if (clean && !topSellerOptions.some((x) => x.toLowerCase() === clean.toLowerCase())) topSellerOptions.push(clean);
  }
  // Unknown products (not a kit product and not matching a kit supply type) get the categorized supplies toggle.
  const unknownProducts = cfg.supplyPickerLabel
    ? unknownRestockProducts(floors, answers, { costsFrom: cfg.costsFrom, servicesFrom: cfg.servicesFrom, salesLogFrom: cfg.salesLogFrom }, [
        ...rows.map((r) => r.product),
        ...(saved?.rows ?? []).map((r) => r.product),
      ])
    : [];
  const showPicker = unknownProducts.length > 0;
  const pickerGroups = showPicker
    ? kitRestockSupplyGroups(floors, answers, { costsFrom: cfg.costsFrom }, cfg.supplyCategories, cfg.otherSupplyCategoryLabel, extraSupplies)
    : [];
  const pickerCount = pickedSupplies.length;
  const pickerClosedLabel =
    pickerCount > 0 && cfg.supplyPickerSelectedLabel
      ? cfg.supplyPickerSelectedLabel.replace("{count}", String(pickerCount))
      : (cfg.supplyPickerLabel ?? "");
  const toggleSupply = (label: string) => {
    setPickedSupplies((prev) => (prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]));
  };
  const addExtraSupply = () => {
    const clean = draftSupply.trim();
    if (!clean) return;
    const existing = allSupplyLabels.find((l) => l.toLowerCase() === clean.toLowerCase());
    const target = existing ?? clean;
    if (!existing) setExtraSupplies((prev) => [...prev, clean]);
    setPickedSupplies((prev) => (prev.includes(target) ? prev : [...prev, target]));
    setDraftSupply("");
    setAddingSupply(false);
  };
  const row = rows[at] ?? rows[0]!;
  const update = (next: DraftStockRow) => setRows((list) => list.map((r, i) => (i === at ? next : r)));
  const rowValid = (r: DraftStockRow) => {
    const started = parseNonNegInt(r.started, 9999);
    return Boolean(r.product.trim()) && started !== null && started >= r.sold;
  };
  const rowsReady = rows.every(rowValid);
  const startedNum = parseNonNegInt(row.started, 9999);
  const soldNum = row.sold;
  const belowSold = startedNum !== null && startedNum < row.sold;
  const leftNum = startedNum !== null && !belowSold ? startedNum - row.sold : null;
  const addRow = () => {
    setRows((list) => [...list, { product: "", started: "", sold: 0 }]);
    setAt(rows.length);
  };
  const removeRow = () => {
    if (rows.length <= 1) return;
    setRows((list) => list.filter((_, i) => i !== at));
    setAt((i) => Math.max(0, i - 1));
  };
  const back = () => (page > 0 ? setPage(0) : onExit());
  const next = () => {
    if (page === 0) {
      if (!rowsReady) return;
      setPage(1);
      return;
    }
    if (!rowsReady) return;
    const parsed = rows.map((r) => {
      const st = parseNonNegInt(r.started, 9999) ?? 0;
      return { product: r.product.trim(), started: st, leftOver: Math.max(0, st - r.sold), sold: r.sold };
    });
    const finalRestock = useTickList ? pickedSupplies.join(", ") : restock.trim();
    onFinish({
      kind: "product-stock-take",
      version: 1,
      rows: parsed,
      topSeller: topSeller.trim(),
      restock: finalRestock,
      ...(useTickList && pickedSupplies.length ? { restockPicked: pickedSupplies } : {}),
    });
  };
  const ready = page === 0 ? rowsReady : Boolean(topSeller.trim() || (useTickList ? pickedSupplies.length > 0 : restock.trim()));
  return (
    <LessonSurface
      title={screen.title}
      onBack={back}
      progress={{ index: page + 1, total: 2 }}
      air="plain"
      footer={showPicker && pickerOpen ? undefined : <LessonContinue disabled={!ready} onClick={next} />}
    >
      <div data-task-screen="product-sales" data-product-step="stock-take" data-order-page={page + 1}>
        {page === 0 ? (
          <>
            <BronzeFirstLead flush tight question={screen.question} guidance={screen.lead} />
            {rows.length > 1 ? (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {rows.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setAt(i)}
                    className={"rounded-full border px-3 py-0.5 font-sans text-[16px] font-semibold " + (i === at ? "border-[#0CC1E0] bg-[#F2FBFD] text-[#19347D]" : "border-[#D5DAE3] bg-white text-[#64748B]")}
                  >
                    {rows[i]?.product.trim() || `${cfg.rowLabel} ${i + 1}`}
                  </button>
                ))}
                <button type="button" onClick={removeRow} className="ml-auto font-sans text-[16px] font-semibold text-[#8A94A8]">
                  {cfg.removeLabel}
                </button>
              </div>
            ) : null}
            <div className="space-y-2.5">
              <div>
                <label htmlFor="ps-stock-product" className={LABEL_CLASS}>{cfg.productLabel}</label>
                <input
                  id="ps-stock-product"
                  type="text"
                  value={row.product}
                  placeholder={cfg.productPlaceholder}
                  onChange={(e) => update({ ...row, product: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ps-stock-started" className={LABEL_CLASS}>{cfg.startedLabel}</label>
                  <input
                    id="ps-stock-started"
                    inputMode="numeric"
                    value={row.started}
                    onChange={(e) => update({ ...row, started: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <p className={LABEL_CLASS}>{cfg.leftOverLabel}</p>
                  <p
                    id="ps-stock-left"
                    data-stock-left=""
                    className="rounded-xl border-[1.5px] border-[#DCE5F0] bg-[#F2FBFD] px-3 py-2 font-sans text-[18px] font-semibold leading-[25px] text-[#0CC1E0]"
                  >
                    {leftNum === null ? "\u00a0" : leftNum}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-dashed border-[#F4D5A7] pt-2">
                <p className={FREDOKA_CLASS + " text-[18px] font-semibold text-[#19347D]"} data-stock-sold="">
                  {cfg.soldLabel} <span className="text-[#0CC1E0]">{soldNum}</span>
                  {cfg.soldFromLogHint ? <span className={"ml-2 font-sans text-[16px] font-normal " + "text-[#64748B]"}>{cfg.soldFromLogHint}</span> : null}
                </p>
                <button type="button" onClick={addRow} className="font-sans text-[16px] font-semibold text-[#0CC1E0]">
                  {cfg.addAnotherLabel}
                </button>
              </div>
              {belowSold && cfg.startedBelowSoldHint ? (
                <p role="alert" data-stock-below-sold="" className="font-sans text-[16px] font-semibold leading-[22px] text-[#B45309]">
                  {cfg.startedBelowSoldHint}
                </p>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <BronzeFirstLead flush tight question={cfg.section2Prompt} guidance={cfg.section2Lead} />
            <div className="mt-1.5 space-y-2.5">
              <div>
                <label htmlFor="ps-stock-top" className={LABEL_CLASS}>{cfg.topSellerLabel}</label>
                <select
                  id="ps-stock-top"
                  data-stock-top-select=""
                  value={topSeller}
                  onChange={(e) => setTopSeller(e.target.value)}
                  className={INPUT_CLASS + " bg-white"}
                >
                  <option value="">{cfg.topSellerSelectPlaceholder ?? cfg.topSellerPlaceholder}</option>
                  {topSellerOptions.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>
              <div>
                <p className={LABEL_CLASS}>{cfg.restockLabel}</p>
                {showPicker ? (
                  <div className="mt-1" data-supply-picker={pickerOpen ? "open" : "closed"}>
                    {!pickerOpen && baseSupplies.length ? (
                      <div className="mb-2 flex flex-wrap gap-2" data-restock-list="true">
                        {allSupplyLabels.map((label) => {
                          const on = pickedSupplies.includes(label);
                          return (
                            <button
                              key={label}
                              type="button"
                              aria-pressed={on}
                              onClick={() => toggleSupply(label)}
                              className={
                                "rounded-full border-[1.5px] px-3 py-1 font-sans text-[16px] font-semibold leading-[22px] " +
                                (on ? "border-[#FFA503] bg-[#FFF7E6] text-[#19347D]" : "border-[#D5DAE3] bg-white text-[#19347D]")
                              }
                            >
                              {on ? "\u2713 " : ""}{label}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                    <button
                      type="button"
                      data-supply-picker-toggle=""
                      aria-expanded={pickerOpen}
                      aria-controls="ps-stock-supply-panel"
                      aria-label={pickerOpen ? cfg.supplyPickerCloseLabel : undefined}
                      onClick={() => setPickerOpen((v) => !v)}
                      className="flex w-full items-center justify-between rounded-xl border-[1.5px] border-[#0CC1E0] bg-white px-3 py-2 text-left font-sans text-[16px] font-semibold leading-[22px] text-[#19347D]"
                    >
                      <span>{pickerOpen ? (cfg.supplyPickerCloseLabel ?? pickerClosedLabel) : pickerClosedLabel}</span>
                      <span aria-hidden="true" className="ml-2 text-[#0CC1E0]">{pickerOpen ? "\u25B2" : "\u25BC"}</span>
                    </button>
                    {pickerOpen ? (
                      <div id="ps-stock-supply-panel" data-supply-picker-panel="" className="mt-1.5 rounded-xl border-[1.5px] border-[#DCE5F0] bg-white">
                        <div className="max-h-[236px] overflow-y-auto px-2 py-1" data-supply-picker-list="">
                          {pickerGroups.map((group) => (
                            <div key={group.label || "other"} className="py-1" data-supply-group={group.label}>
                              {group.label ? (
                                <p className={FREDOKA_CLASS + " px-1 pb-0.5 text-[16px] font-semibold leading-[22px] text-[#64748B]"}>{group.label}</p>
                              ) : null}
                              {group.supplies.map((sup) => {
                                const on = pickedSupplies.includes(sup.label);
                                return (
                                  <button
                                    key={sup.label}
                                    type="button"
                                    role="checkbox"
                                    aria-checked={on}
                                    onClick={() => toggleSupply(sup.label)}
                                    className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left font-sans text-[18px] font-semibold leading-[24px] text-[#19347D]"
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={
                                        "flex h-6 w-6 flex-none items-center justify-center rounded-md border-[1.5px] text-[16px] " +
                                        (on ? "border-[#FFA503] bg-[#FFA503] text-white" : "border-[#8A94A8] bg-white")
                                      }
                                    >
                                      {on ? "\u2713" : ""}
                                    </span>
                                    <span>{sup.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                        {cfg.supplyPickerContinueLabel ? (
                          <div className="flex justify-start border-t border-[#DCE5F0] px-3 py-2">
                            <button
                              type="button"
                              data-supply-picker-continue=""
                              disabled={!ready}
                              onClick={next}
                              className="h-10 min-w-[140px] rounded-full bg-[#19347D] px-6 font-sans text-[16px] font-semibold text-white disabled:opacity-35"
                            >
                              {cfg.supplyPickerContinueLabel}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : useTickList ? (
                  <>
                    <div className="mt-1 flex flex-wrap gap-2" data-restock-list="true">
                      {allSupplyLabels.map((label) => {
                        const on = pickedSupplies.includes(label);
                        return (
                          <button
                            key={label}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleSupply(label)}
                            className={
                              "rounded-full border-[1.5px] px-3 py-1 font-sans text-[16px] font-semibold leading-[22px] " +
                              (on
                                ? "border-[#FFA503] bg-[#FFF7E6] text-[#19347D]"
                                : "border-[#D5DAE3] bg-white text-[#19347D]")
                            }
                          >
                            {on ? "\u2713 " : ""}{label}
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <input
                    id="ps-stock-restock"
                    type="text"
                    value={restock}
                    placeholder={cfg.restockPlaceholder}
                    onChange={(e) => setRestock(e.target.value)}
                    className={INPUT_CLASS}
                  />
                )}
                {cfg.addSupplyLabel && (showPicker || useTickList) && !(showPicker && pickerOpen) ? (
                  addingSupply ? (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        id="ps-stock-add-supply"
                        type="text"
                        value={draftSupply}
                        placeholder={cfg.addSupplyPlaceholder ?? cfg.restockPlaceholder}
                        onChange={(e) => setDraftSupply(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addExtraSupply();
                          }
                        }}
                        className={INPUT_CLASS}
                      />
                      <button
                        type="button"
                        onClick={addExtraSupply}
                        className="flex-none rounded-xl bg-[#0CC1E0] px-3.5 py-2 font-sans text-[16px] font-semibold text-white"
                      >
                        {cfg.addSupplyButtonLabel ?? "+"}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingSupply(true)}
                      className="mt-2 font-sans text-[16px] font-semibold text-[#0CC1E0]"
                    >
                      {cfg.addSupplyLabel}
                    </button>
                  )
                ) : null}
              </div>
            </div>
          </>
        )}
      </div>
    </LessonSurface>
  );
}

function CashCheckStep({
  screen,
  answers,
  onExit,
  onFinish,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  floors: readonly LaunchpadFloor[];
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
  onOpenBronze?: (bronzeId: string) => void;
}) {
  const cfg = screen.cashCheck;
  const saved = productCashCheckOf(answers, screen.answerKey);
  const salesLog = cfg ? productSalesLogOf(answers, cfg.salesLogFrom) : undefined;
  const { cashTotal, digitalTotal } = salesLogTotals(salesLog);
  const [cashFloat, setCashFloat] = useState(() => {
    if (!saved) return "";
    const v = saved.cashFloat ?? saved.startingChange;
    return typeof v === "number" ? String(v) : "";
  });
  if (!cfg) return null;
  // Empty counts as 0; anything that is not a plain dollar amount counts as 0 too.
  const floatNum = cashFloat.trim() === "" ? 0 : (parseNonNeg(cashFloat, 99999) ?? 0);
  const totalRevenue = totalRevenueOf(cashTotal, digitalTotal, floatNum);
  const finish = () => {
    onFinish({
      kind: "product-cash-check",
      version: 1,
      cashFloat: floatNum,
      totalCashSales: cashTotal,
      totalDigitalSales: digitalTotal,
      totalRevenue,
      // Older fields kept so earlier readers and saves stay compatible.
      startingChange: floatNum,
      cashInJar: round2(cashTotal + floatNum),
      cashEarned: cashTotal,
      notesTotal: round2(cashTotal + digitalTotal),
      digitalPayments: digitalTotal,
      match: "summary",
    });
  };
  const labelClass = FREDOKA_CLASS + " text-[18px] font-semibold leading-[23px] text-[#19347D]";
  const tagClass = "font-sans text-[16px] font-medium leading-[20px] text-[#4A5F8A]";
  const noteClass = "font-sans text-[16px] font-normal leading-[20px] text-[#525B6B]";
  const valueClass = FREDOKA_CLASS + " pt-px text-right text-[20px] font-semibold leading-[24px] tabular-nums text-[#19347D]";
  return (
    <LessonSurface
      title={screen.title}
      onBack={onExit}
      air="plain"
      footer={<LessonContinue disabled={false} onClick={finish} />}
    >
      <div data-task-screen="product-sales" data-product-step="cash-check" data-sales-summary="">
        <BronzeFirstLead flush tight question={screen.question} />
        <div className="mt-3 flex flex-col gap-3 rounded-2xl border-[1.5px] border-[#D9E5F2] bg-[#F7FAFD] px-4 py-3.5" data-summary-card="">
          <div className="grid grid-cols-[1fr_auto] items-start gap-x-3" data-summary-row="cash">
            <div className="flex flex-col gap-0.5">
              <p className={labelClass}>{cfg.cashSalesLabel}</p>
              {cfg.fromSalesLogTag ? <p className={tagClass} data-summary-tag="cash">{cfg.fromSalesLogTag}</p> : null}
              {cfg.cashSalesNote ? <p className={noteClass} data-summary-note="cash">{cfg.cashSalesNote}</p> : null}
            </div>
            <p className={valueClass} data-summary-value="cash">{moneyText(cashTotal)}</p>
          </div>
          <div className="grid grid-cols-[1fr_auto] items-start gap-x-3" data-summary-row="digital">
            <div className="flex flex-col gap-0.5">
              <p className={labelClass}>{cfg.digitalSalesLabel}</p>
              {cfg.fromSalesLogTag ? <p className={tagClass} data-summary-tag="digital">{cfg.fromSalesLogTag}</p> : null}
              {cfg.digitalSalesNote ? <p className={noteClass} data-summary-note="digital">{cfg.digitalSalesNote}</p> : null}
            </div>
            <p className={valueClass} data-summary-value="digital">{moneyText(digitalTotal)}</p>
          </div>
          <div className="grid grid-cols-[1fr_auto] items-start gap-x-3" data-summary-row="float">
            <div className="flex flex-col gap-0.5">
              <label htmlFor="ps-cash-float" className={labelClass}>{cfg.cashFloatLabel}</label>
              {cfg.cashFloatNote ? <p className={noteClass} data-summary-note="float">{cfg.cashFloatNote}</p> : null}
            </div>
            <div className="flex w-[104px] items-center rounded-xl border-2 border-[#0CC1E0] bg-white px-3 shadow-[0_1px_3px_rgba(12,193,224,0.14)]" data-summary-input="float">
              <span className="font-sans text-[18px] font-semibold text-[#525B6B]" aria-hidden="true">{cfg.currencyPrefix}</span>
              <input
                id="ps-cash-float"
                inputMode="decimal"
                value={cashFloat}
                placeholder={cfg.amountPlaceholder}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "" || /^\$?\d*(\.\d{0,2})?$/.test(v.trim())) setCashFloat(v);
                }}
                className="w-full min-w-0 bg-transparent py-1.5 pl-1 text-right font-sans text-[19px] font-semibold leading-[24px] text-[#19347D] outline-none placeholder:text-[16px] placeholder:text-[#8A94A8]"
              />
            </div>
          </div>
          <div className="h-[1.5px] bg-[#CBD9EB]" aria-hidden="true" data-summary-divider="" />
          <div data-summary-row="revenue">
            <div className="grid grid-cols-[1fr_auto] items-start gap-x-3">
              <p className={FREDOKA_CLASS + " text-[19px] font-semibold leading-[24px] text-[#19347D]"}>{cfg.totalRevenueLabel}</p>
              <p className={FREDOKA_CLASS + " text-right text-[24px] font-semibold leading-[26px] tabular-nums text-[#0CC1E0]"} data-summary-value="revenue">
                {moneyText(totalRevenue)}
              </p>
            </div>
            {cfg.revenueNote ? <p className={"mt-1 " + noteClass} data-summary-note="revenue">{cfg.revenueNote}</p> : null}
          </div>
        </div>
        {screen.note ? <p className={"mt-3 " + LESSON_HINT} data-summary-record-note="">{screen.note}</p> : null}
      </div>
    </LessonSurface>
  );
}

/** Amount text for a supply cost input: whole dollars stay whole, cents keep two places. */
function supplyCostText(n: number): string {
  const r = round2(n);
  return Number.isInteger(r) ? String(r) : r.toFixed(2);
}

/** Live number from what the learner typed; empty or a lone dot counts as 0. */
function supplyCostValue(text: string, fallback: number): number {
  const cleaned = text.trim().replace(/^\$/, "");
  if (cleaned === "" || cleaned === ".") return 0;
  const n = parseNonNeg(cleaned, 99999);
  return n ?? fallback;
}

function ProfitSummaryStep({
  screen,
  answers,
  floors,
  onExit,
  onFinish,
  onSaveAnswer,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  floors: readonly LaunchpadFloor[];
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
  onSaveAnswer?: (answerKey: string, answer: LaunchpadAnswer) => void;
}) {
  const cfg = screen.profitSummary;
  const keys = {
    salesLogFrom: cfg?.salesLogFrom ?? "",
    costsFrom: cfg?.costsFrom ?? "",
    servicesFrom: cfg?.servicesFrom ?? "",
  };
  const base = computeProductProfit(floors, answers, keys);
  const saved = computeProductProfitWithOverrides(floors, answers, keys);
  // What the learner typed in each row's supply cost box, kept as text so typing is never rewritten.
  const [drafts, setDrafts] = useState<Record<number, string>>(() =>
    Object.fromEntries(saved.rows.map((row) => [row.index, supplyCostText(row.supplyCost)])),
  );
  if (!cfg) return null;

  const rowsFor = (typed: Record<number, string>) =>
    base.rows.map((row) => {
      const text = typed[row.index];
      const supplyCost = round2(text === undefined ? row.supplyCost : supplyCostValue(text, row.supplyCost));
      return { ...row, supplyCost, profit: round2(row.sales - supplyCost) };
    });
  const rows = rowsFor(drafts);
  const totalSupplyCost = round2(rows.reduce((sum, row) => sum + row.supplyCost, 0));
  const revenueBase = round2(base.totalProfit + base.totalSupplyCost);
  const totalProfit = round2(revenueBase - totalSupplyCost);

  // Keep only rows whose supply cost differs from the Level 2 estimate.
  const persist = (typed: Record<number, string> = drafts) => {
    if (!onSaveAnswer) return;
    const changed = rowsFor(typed)
      .filter((row) => Math.abs(row.supplyCost - row.estimatedSupplyCost) >= 0.005)
      .map((row) => ({ index: row.index, product: row.product, supplyCost: row.supplyCost }));
    onSaveAnswer(PRODUCT_SUPPLY_COSTS_KEY, { kind: "product-supply-costs", version: 1, rows: changed });
  };

  const finish = () => {
    persist();
    const jobs =
      rows.length > 0
        ? rows.map((r) => ({ serviceId: r.serviceId, paid: Math.min(9999, Math.max(0, r.sales)) }))
        : [{ serviceId: "sales-day", paid: 0 }];
    onFinish({ kind: "record-job", version: 1, jobs });
  };
  const leave = () => {
    persist();
    onExit();
  };

  const labelClass = FREDOKA_CLASS + " text-[18px] font-semibold leading-[24px] text-[#19347D]";
  return (
    <LessonSurface title={screen.title} onBack={leave} air="plain" footer={<LessonContinue disabled={false} onClick={finish} />}>
      <div data-task-screen="product-sales" data-product-step="profit-summary">
        <BronzeFirstLead flush tight question={screen.question} guidance={screen.lead} />
        {rows.length === 0 ? (
          <p className={"mt-2 " + LESSON_BODY}>{cfg.emptyFallback}</p>
        ) : (
          <div className="mt-1.5 space-y-2">
            {rows.map((row) => {
              const inputId = "ps-profit-supply-" + row.index;
              const showEstimated = row.estimated && Math.abs(row.supplyCost - row.estimatedSupplyCost) < 0.005;
              return (
                <div key={row.serviceId + "-" + row.index} className="rounded-xl border border-[#DCE5F0] bg-white px-3 py-2" data-profit-row={row.index}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className={labelClass}>{row.product}</p>
                    <p className="whitespace-nowrap font-sans text-[16px] leading-[22px] text-[#19347D]" data-profit-sales={row.index}>
                      {cfg.salesLabel} <strong className="font-semibold">{moneyText(row.sales)}</strong>
                    </p>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-3">
                    <label htmlFor={inputId} className="font-sans text-[16px] leading-[22px] text-[#19347D]">
                      {cfg.supplyCostsLabel.replace(/:\s*$/, "")}
                      {showEstimated ? (
                        <span className="block text-[#525B6B]" data-profit-estimated={row.index}>
                          {cfg.estimatedTag}
                        </span>
                      ) : null}
                    </label>
                    <div
                      className="flex w-[112px] flex-none items-center rounded-xl border-2 border-[#0CC1E0] bg-white px-3 shadow-[0_1px_3px_rgba(12,193,224,0.14)]"
                      data-profit-supply-box={row.index}
                    >
                      <span className="font-sans text-[18px] font-semibold text-[#525B6B]" aria-hidden="true">$</span>
                      <input
                        id={inputId}
                        inputMode="decimal"
                        autoComplete="off"
                        value={drafts[row.index] ?? supplyCostText(row.supplyCost)}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === "" || /^\$?\d*(\.\d{0,2})?$/.test(v.trim())) {
                            const next = { ...drafts, [row.index]: v };
                            setDrafts(next);
                            // Save as they type, so leaving any way (Continue, Back, closing) keeps the change.
                            persist(next);
                          }
                        }}
                        onBlur={() => {
                          const text = drafts[row.index];
                          if (text === undefined) return;
                          const n = supplyCostValue(text, row.estimatedSupplyCost);
                          const next = { ...drafts, [row.index]: supplyCostText(n) };
                          setDrafts(next);
                          persist(next);
                        }}
                        className="w-full min-w-0 bg-transparent py-1.5 pl-1 text-right font-sans text-[18px] font-semibold leading-[24px] text-[#19347D] outline-none"
                        data-profit-supply-input={row.index}
                      />
                    </div>
                  </div>
                  <p className="mt-1 text-right font-sans text-[16px] leading-[22px] text-[#19347D]" data-profit-value={row.index}>
                    {cfg.profitLabel} <strong className="font-semibold text-[#0CC1E0]">{moneyText(row.profit)}</strong>
                  </p>
                </div>
              );
            })}
            <div className="rounded-2xl border-2 border-[#0CC1E0] bg-[#F2FBFD] px-3.5 py-2.5">
              <p className={labelClass} data-profit-total="">
                {cfg.totalProfitLabel} <span className="text-[#0CC1E0]">{moneyText(totalProfit)}</span>
              </p>
            </div>
          </div>
        )}
        {screen.note ? <p className={"mt-2.5 " + LESSON_HINT}>{screen.note}</p> : null}
      </div>
    </LessonSurface>
  );
}
