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
import { chosenServices } from "@/lib/launchpad/content/know-your-cost/logic";
import {
  computeProductProfit,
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

const CASH_FIGURE_CLASS = FREDOKA_CLASS + " text-[18px] font-semibold leading-[24px] text-[#19347D]";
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
  onOpenBronze,
}: {
  screen: LaunchpadProductSalesScreen;
  answers?: LaunchpadAnswers;
  floors?: readonly LaunchpadFloor[];
  onExit: () => void;
  onFinish: (answer: LaunchpadAnswer) => void;
  /** Opens another bronze in the same silver by id (Check your sales total -> Log your sales). */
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
      return <ProfitSummaryStep screen={screen} answers={answers} floors={floors} onExit={onExit} onFinish={onFinish} />;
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
                          <div className="flex justify-center border-t border-[#DCE5F0] px-2 py-2">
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
  floors,
  onExit,
  onFinish,
  onOpenBronze,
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
  const digitalTotal = round2((salesLog?.rows ?? []).reduce((sum, r) => sum + salesLogSplit(r).digitalPaid, 0));
  const loggedTotal = salesLog?.totalPaid ?? 0;
  const [startingChange, setStartingChange] = useState(() => (saved ? String(saved.startingChange) : ""));
  const [cashInJar, setCashInJar] = useState(() => (saved ? String(saved.cashInJar) : ""));
  if (!cfg) return null;
  const startNum = parseNonNeg(startingChange, 99999);
  const jarNum = parseNonNeg(cashInJar, 99999);
  const cashFromSales = startNum !== null && jarNum !== null ? round2(jarNum - startNum) : null;
  const totalCollected = cashFromSales !== null ? round2(cashFromSales + digitalTotal) : null;
  const diff = totalCollected !== null ? round2(totalCollected - loggedTotal) : null;
  const absDiff = diff !== null ? round2(Math.abs(diff)) : null;
  const ready = startNum !== null && jarNum !== null;
  const salesLogBronzeId = (() => {
    for (const floor of floors)
      for (const silver of floor.silvers)
        for (const bronze of silver.bronzes)
          for (const task of bronze.tasks)
            for (const sc of task.screens)
              if (sc.type === "product-sales" && sc.step === "sales-log") return bronze.id;
    return null;
  })();
  const editSalesLog = () => {
    if (!onOpenBronze || !salesLogBronzeId) return;
    try {
      window.sessionStorage.setItem(EDIT_SALES_LOG_FLAG, "1");
    } catch {
      // Storage blocked: still jump, just without focusing the field.
    }
    onOpenBronze(salesLogBronzeId);
  };
  const finish = () => {
    if (!ready || startNum === null || jarNum === null || cashFromSales === null || diff === null || absDiff === null) return;
    const match = absDiff === 0 ? "exact" : absDiff <= 2 ? "close" : "recheck";
    onFinish({
      kind: "product-cash-check",
      version: 1,
      startingChange: startNum,
      cashInJar: jarNum,
      cashEarned: cashFromSales,
      notesTotal: loggedTotal,
      digitalPayments: digitalTotal,
      difference: diff,
      match,
    });
  };
  return (
    <LessonSurface
      title={screen.title}
      onBack={onExit}
      air="plain"
      footer={<LessonContinue disabled={!ready} onClick={finish} />}
    >
      <div data-task-screen="product-sales" data-product-step="cash-check">
        <BronzeFirstLead flush tight question={screen.question} guidance={screen.lead} />
        <div className="mt-1 space-y-2">
          <div className="grid grid-cols-2 items-end gap-2.5" data-cash-inputs="">
            <div className="flex h-full flex-col justify-end">
              <label htmlFor="ps-cash-start" className={"mb-1 block " + FREDOKA_CLASS + " text-[16px] font-semibold leading-[20px] text-[#19347D]"}>
                {cfg.startingChangeLabel}
              </label>
              <div className="flex items-center rounded-xl border-[1.5px] border-[#D5DAE3] bg-white px-2.5">
                <span className="font-sans text-[18px] font-semibold text-[#19347D]" aria-hidden="true">{cfg.currencyPrefix}</span>
                <input
                  id="ps-cash-start"
                  inputMode="decimal"
                  value={startingChange}
                  placeholder={cfg.amountPlaceholder}
                  onChange={(e) => setStartingChange(e.target.value)}
                  className="w-full min-w-0 bg-transparent py-1.5 pl-1 font-sans text-[18px] leading-[24px] text-[#19347D] outline-none placeholder:text-[16px] placeholder:text-[#8A94A8]"
                />
              </div>
            </div>
            <div className="flex h-full flex-col justify-end">
              <label htmlFor="ps-cash-jar" className={"mb-1 block " + FREDOKA_CLASS + " text-[16px] font-semibold leading-[20px] text-[#19347D]"}>
                {cfg.cashInJarLabel}
              </label>
              <div className="flex items-center rounded-xl border-[1.5px] border-[#D5DAE3] bg-white px-2.5">
                <span className="font-sans text-[18px] font-semibold text-[#19347D]" aria-hidden="true">{cfg.currencyPrefix}</span>
                <input
                  id="ps-cash-jar"
                  inputMode="decimal"
                  value={cashInJar}
                  placeholder={cfg.amountPlaceholder}
                  onChange={(e) => setCashInJar(e.target.value)}
                  className="w-full min-w-0 bg-transparent py-1.5 pl-1 font-sans text-[18px] leading-[24px] text-[#19347D] outline-none placeholder:text-[16px] placeholder:text-[#8A94A8]"
                />
              </div>
            </div>
          </div>
          <div className="space-y-1 rounded-xl border border-[#DCE5F0] bg-[#F8FAFC] px-3 py-2" data-cash-summary="">
            <p className={CASH_FIGURE_CLASS} data-cash-figure="have">
              {cfg.moneyHaveLabel ?? cfg.totalCollectedLabel} <span className="text-[#0CC1E0]">{totalCollected === null ? "" : moneyText(totalCollected)}</span>
            </p>
            <p className={CASH_FIGURE_CLASS} data-cash-figure="logged">
              {cfg.salesLoggedLabel ?? cfg.loggedSalesLabel} <span className="text-[#0CC1E0]">{moneyText(loggedTotal)}</span>
            </p>
          </div>
          {absDiff !== null ? (
            absDiff === 0 ? (
              <p
                data-cash-match="exact"
                className="rounded-xl border border-[#22A06B] bg-[#EAF8F1] px-3 py-1.5 font-sans text-[16px] font-semibold leading-[22px] text-[#19347D]"
              >
                {cfg.matchOkText ?? cfg.matchExactText}
              </p>
            ) : (
              <div
                data-cash-match="off"
                className="rounded-xl border border-[#FFA503] bg-[#FFF7E6] px-3 py-2"
              >
                <p className="font-sans text-[16px] font-semibold leading-[22px] text-[#19347D]">
                  {diff !== null && diff > 0 && cfg.offMoreBefore !== undefined && cfg.offMoreAfter !== undefined
                    ? cfg.offMoreBefore + moneyText(absDiff) + cfg.offMoreAfter
                    : diff !== null && diff < 0 && cfg.offLessBefore !== undefined && cfg.offLessAfter !== undefined
                      ? cfg.offLessBefore + moneyText(absDiff) + cfg.offLessAfter
                      : cfg.matchOffBefore + moneyText(absDiff) + cfg.matchOffAfter}
                </p>
                {cfg.editSalesLogLabel && onOpenBronze && salesLogBronzeId ? (
                  <button
                    type="button"
                    data-cash-edit-sales-log=""
                    onClick={editSalesLog}
                    className="mt-1.5 rounded-full bg-[#19347D] px-4 py-1.5 font-sans text-[16px] font-semibold text-white"
                  >
                    {cfg.editSalesLogLabel}
                  </button>
                ) : null}
              </div>
            )
          ) : null}
          {screen.note ? <p className={LESSON_HINT}>{screen.note}</p> : null}
        </div>
      </div>
    </LessonSurface>
  );
}

function ProfitSummaryStep({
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
  const cfg = screen.profitSummary;
  if (!cfg) return null;
  const summary = computeProductProfit(floors, answers, {
    salesLogFrom: cfg.salesLogFrom,
    costsFrom: cfg.costsFrom,
    servicesFrom: cfg.servicesFrom,
  });
  const finish = () => {
    const jobs =
      summary.rows.length > 0
        ? summary.rows.map((r) => ({ serviceId: r.serviceId, paid: Math.min(9999, Math.max(0, r.sales)) }))
        : [{ serviceId: "sales-day", paid: 0 }];
    onFinish({ kind: "record-job", version: 1, jobs });
  };
  return (
    <LessonSurface title={screen.title} onBack={onExit} air="plain" footer={<LessonContinue disabled={false} onClick={finish} />}>
      <div data-task-screen="product-sales" data-product-step="profit-summary">
        <BronzeFirstLead flush tight question={screen.question} guidance={screen.lead} />
        {summary.rows.length === 0 ? (
          <p className={"mt-2 " + LESSON_BODY}>{cfg.emptyFallback}</p>
        ) : (
          <div className="mt-1.5 space-y-2">
            {summary.rows.map((row, idx) => (
              <div key={row.serviceId + "-" + idx} className="rounded-xl border border-[#DCE5F0] bg-white px-3 py-2">
                <p className={FREDOKA_CLASS + " text-[18px] font-semibold leading-[24px] text-[#19347D]"}>{row.product}</p>
                <p className="mt-0.5 font-sans text-[16px] leading-[22px] text-[#19347D]">
                  {cfg.salesLabel} <strong className="font-semibold">{moneyText(row.sales)}</strong>
                  {" | "}
                  {cfg.supplyCostsLabel} <strong className="font-semibold">{moneyText(row.supplyCost)}</strong>
                  {row.estimated ? " " + cfg.estimatedTag : ""}
                  {" | "}
                  {cfg.profitLabel} <strong className="font-semibold text-[#0CC1E0]">{moneyText(row.profit)}</strong>
                </p>
              </div>
            ))}
            <div className="rounded-2xl border-2 border-[#0CC1E0] bg-[#F2FBFD] px-3.5 py-2.5">
              <p className={FREDOKA_CLASS + " text-[18px] font-semibold leading-[24px] text-[#19347D]"}>
                {cfg.totalProfitLabel} <span className="text-[#0CC1E0]">{moneyText(summary.totalProfit)}</span>
              </p>
            </div>
          </div>
        )}
        {screen.note ? <p className={"mt-2.5 " + LESSON_HINT}>{screen.note}</p> : null}
      </div>
    </LessonSurface>
  );
}
