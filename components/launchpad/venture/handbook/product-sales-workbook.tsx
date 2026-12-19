"use client";

import type { ReactNode } from "react";

import type { LaunchpadFloor, LaunchpadProductSalesScreen, LaunchpadSilver, ProductSalesWorkbookCopy } from "@/lib/launchpad/content/types";
import {
  fieldsOf,
  productCashCheckOf,
  productSalesLogOf,
  productStockTakeOf,
  salesLogSplit,
  selectionOf,
} from "@/lib/launchpad/content/answers";
import { moneyText } from "@/lib/launchpad/content/delivery/logic";
import { computeProductProfit } from "@/lib/launchpad/content/product-sales/profit";
import { useLaunchpadAnswers } from "@/components/launchpad/venture/identity/answers-context";
import { useSurfaceCopy } from "@/components/launchpad/venture/surface-copy";
import { AccentLabel, HandRule } from "@/components/launchpad/venture/handbook/paper-art";
import { FREDOKA_HEADING_CLASS } from "@/components/launchpad/venture/identity/identity-fonts";

const WORKBOOK_BODY = "font-sans text-[18px] font-normal leading-[26px] text-[#19347D]";
const WORKBOOK_ANSWER = "font-semibold text-[#0CC1E0]";
const CELL = "px-1.5 py-1 text-right tabular-nums";
const HEAD_CELL = "px-1.5 pb-1 text-right font-semibold";

function productSalesScreens(silver: LaunchpadSilver): LaunchpadProductSalesScreen[] {
  const out: LaunchpadProductSalesScreen[] = [];
  for (const bronze of silver.bronzes) {
    for (const task of bronze.tasks) {
      for (const screen of task.screens) {
        if (screen.type === "product-sales") out.push(screen);
      }
    }
  }
  return out;
}

function floorsProductSalesScreens(floors: readonly LaunchpadFloor[] | undefined): LaunchpadProductSalesScreen[] {
  const out: LaunchpadProductSalesScreen[] = [];
  for (const floor of floors ?? []) {
    for (const silver of floor.silvers) out.push(...productSalesScreens(silver));
  }
  return out;
}


const PLAN_BODY = "font-sans text-[14px] font-normal leading-[17px] text-[#19347D]";

/** Compact plan-page heading: same Fredoka aqua label and swash, with no extra top gap, so the pitch fits on 390x844. */
function PlanHeading({ children, as: Tag = "h3" }: { children: ReactNode; as?: "h2" | "h3" }) {
  return (
    <Tag className={FREDOKA_HEADING_CLASS + " flex flex-col gap-px text-[17px] font-bold leading-[20px] text-[#0CC1E0]"}>
      {children}
      <svg width="286" height="5" viewBox="0 0 74 7" preserveAspectRatio="none" aria-hidden="true">
        <path d="M2 4.6C18 2 40 2.2 72 3.4" fill="none" stroke="#0CC1E0" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </Tag>
  );
}

function PageTitle({ children }: { children: string }) {
  return (
    <>
      <AccentLabel as="h2" tight>
        {children}
      </AccentLabel>
      <HandRule className="mb-2 mt-2" />
    </>
  );
}

function SectionHeading({ children, first = false }: { children: string; first?: boolean }) {
  return (
    <div className={first ? "" : "mt-3"}>
      <AccentLabel tight>{children}</AccentLabel>
    </div>
  );
}

function Empty({ text }: { text: string | undefined }) {
  return text ? <p className={"mt-1 " + WORKBOOK_BODY}>{text}</p> : null;
}

function Answer({ text }: { text: string }) {
  return (
    <p className={"mt-1 " + WORKBOOK_BODY}>
      <span className={WORKBOOK_ANSWER}>{text}</span>
    </p>
  );
}

/** Workbook Level 5 "My sales plan" page for product kits. */
export function ProductPlanWorkbookPage({ silver }: { silver: LaunchpadSilver }) {
  const ctx = useLaunchpadAnswers();
  const s = useSurfaceCopy();
  const screens = productSalesScreens(silver);
  const checklists = screens.filter((sc) => sc.step === "checklist-pick" && sc.handbookLabel);
  const pitchScreen = screens.find((sc) => sc.step === "pitch-builder");
  const pitchText = pitchScreen ? fieldsOf(ctx?.answers, pitchScreen.answerKey)?.values?.pitch : undefined;
  const title = screens.find((sc) => sc.workbook?.title)?.workbook?.title ?? silver.title;

  return (
    // pb: when every checklist item is picked the pitch runs past the paper bottom; the extra
    // scroll room lets the learner scroll the full pitch clear of "Page 21" and the level tabs.
    <div className="pb-12" data-product-workbook="product-plan">
      <PlanHeading as="h2">{title}</PlanHeading>
      <HandRule className="mb-0.5 mt-0.5" />
      {checklists.map((sc) => {
        const picked = selectionOf(ctx?.answers, sc.answerKey)?.selected ?? [];
        const labels = picked.map((id) => sc.options?.find((o) => o.id === id)?.label ?? id).filter(Boolean);
        return (
          <div key={sc.id} className="mt-0.5">
            <PlanHeading>{sc.handbookLabel}</PlanHeading>
            {labels.length ? (
              <p className={"mt-0.5 " + PLAN_BODY}>
                <span className={WORKBOOK_ANSWER}>{labels.join(s.list.comma)}</span>
              </p>
            ) : (
              <Empty text={sc.workbook?.emptyFallback} />
            )}
          </div>
        );
      })}
      {pitchScreen && pitchScreen.handbookLabel ? (
        <div className="mt-0.5">
          <PlanHeading>{pitchScreen.handbookLabel}</PlanHeading>
          {typeof pitchText === "string" && pitchText.trim() ? (
            <p data-no-rhythm-doodle="" className={"mt-1 rounded-xl border border-[#DCE5F0] bg-[#F2FBFD] px-3 py-1 " + PLAN_BODY}>
              <span className={WORKBOOK_ANSWER}>{pitchText.trim()}</span>
            </p>
          ) : (
            <Empty text={pitchScreen.workbook?.emptyFallback} />
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Workbook Level 5 "My sales day" page for product kits (replaces the service order tracker). */
export function ProductSalesDayWorkbookPage({ silver }: { silver: LaunchpadSilver }) {
  const ctx = useLaunchpadAnswers();
  const s = useSurfaceCopy();
  const screen = productSalesScreens(silver).find((sc) => sc.step === "send-off-checkin");
  const wb = screen?.workbook;
  if (!screen || !wb) return null;
  const pick = selectionOf(ctx?.answers, screen.answerKey)?.selected[0];
  const entry = pick ? wb.checkIns?.find((c) => c.id === pick) : undefined;
  const fallbackLabel = pick ? screen.checkIn?.options.find((o) => o.id === pick)?.label : undefined;

  let recap: string[] = [];
  if (wb.recapFrom) {
    const locScreen = floorsProductSalesScreens(ctx?.floors).find((sc) => sc.answerKey === wb.recapFrom);
    const picked = selectionOf(ctx?.answers, wb.recapFrom)?.selected ?? [];
    recap = picked.map((id) => locScreen?.options?.find((o) => o.id === id)?.label ?? id).filter(Boolean);
  }

  return (
    <div data-product-workbook="product-sales-day">
      <PageTitle>{wb.title}</PageTitle>
      {wb.heading ? <SectionHeading first>{wb.heading}</SectionHeading> : null}
      {entry ? (
        <>
          <Answer text={entry.label} />
          <p className={WORKBOOK_BODY}>{entry.line}</p>
        </>
      ) : fallbackLabel ? (
        <Answer text={fallbackLabel} />
      ) : (
        <Empty text={wb.emptyFallback} />
      )}
      {recap.length && wb.recapLabel ? (
        <p className={"mt-3 " + WORKBOOK_BODY}>
          {wb.recapLabel} <span className={WORKBOOK_ANSWER}>{recap.join(s.list.comma)}</span>
        </p>
      ) : null}
    </div>
  );
}

/** Workbook Level 5 "My sales and cash check" page for product kits. */
export function ProductSalesRecordWorkbookPage({ silver }: { silver: LaunchpadSilver }) {
  const ctx = useLaunchpadAnswers();
  const screens = productSalesScreens(silver);
  const logScreen = screens.find((sc) => sc.step === "sales-log");
  const cashScreen = screens.find((sc) => sc.step === "cash-check");
  const logWb = logScreen?.workbook;
  const cashWb = cashScreen?.workbook;
  if (!logScreen || !logWb) return null;
  const log = productSalesLogOf(ctx?.answers, logScreen.answerKey);
  const cash = cashScreen ? productCashCheckOf(ctx?.answers, cashScreen.answerKey) : undefined;
  const cols = logWb.columns;

  let status = "";
  let collected = 0;
  let logged = 0;
  if (cash) {
    const digital = cash.digitalPayments ?? (log ? log.rows.reduce((sum, r) => sum + salesLogSplit(r).digitalPaid, 0) : 0);
    collected = Math.round((cash.cashEarned + digital) * 100) / 100;
    logged = cash.notesTotal;
    const diff = cash.difference ?? Math.round((collected - logged) * 100) / 100;
    if (Math.round(diff * 100) === 0) status = cashWb?.matchText ?? "";
    else status = (cashWb?.offTemplate ?? "").replace("{{diff}}", moneyText(Math.abs(diff)));
  }

  return (
    <div data-product-workbook="product-sales-record">
      <PageTitle>{logWb.title}</PageTitle>
      {logWb.heading ? <SectionHeading first>{logWb.heading}</SectionHeading> : null}
      {log?.rows.length && cols ? (
        <>
          <table className={"mt-1 w-full border-collapse " + WORKBOOK_BODY}>
            <thead>
              <tr className="border-b border-[#D9D1C3] text-[16px]">
                <th className="px-1.5 pb-1 text-left font-semibold">{cols.product}</th>
                <th className={HEAD_CELL}>{cols.sold}</th>
                <th className={HEAD_CELL}>{cols.total}</th>
                <th className={HEAD_CELL}>{cols.cash}</th>
                <th className={HEAD_CELL}>{cols.digital}</th>
              </tr>
            </thead>
            <tbody>
              {log.rows.map((row, i) => {
                const split = salesLogSplit(row);
                return (
                  <tr key={i} className="border-b border-dashed border-[#F4D5A7]">
                    <td className={"px-1.5 py-1 " + WORKBOOK_ANSWER}>{row.product}</td>
                    <td className={CELL}>{row.qty}</td>
                    <td className={CELL}>{moneyText(row.totalPaid)}</td>
                    <td className={CELL}>{moneyText(split.cashPaid)}</td>
                    <td className={CELL}>{moneyText(split.digitalPaid)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {logWb.totalLabel ? (
            <p className={"mt-2 font-semibold " + WORKBOOK_BODY}>
              {logWb.totalLabel} <span className={WORKBOOK_ANSWER}>{moneyText(log.totalPaid)}</span>
            </p>
          ) : null}
        </>
      ) : (
        <Empty text={logWb.emptyFallback} />
      )}
      {cashWb ? (
        <>
          {cashWb.heading ? <SectionHeading>{cashWb.heading}</SectionHeading> : null}
          {cash && cashWb.fields ? (
            <>
              <dl className={"mt-1 " + WORKBOOK_BODY}>
                <div className="flex justify-between gap-3">
                  <dt>{cashWb.fields.collected}</dt>
                  <dd className={WORKBOOK_ANSWER}>{moneyText(collected)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>{cashWb.fields.logged}</dt>
                  <dd className={WORKBOOK_ANSWER}>{moneyText(logged)}</dd>
                </div>
              </dl>
              {status ? <p className={"mt-1 font-semibold " + WORKBOOK_BODY}>{status}</p> : null}
            </>
          ) : (
            <Empty text={cashWb.emptyFallback} />
          )}
        </>
      ) : null}
    </div>
  );
}

/** Workbook Level 5 "My stock take" page for product kits. */
export function ProductStockTakeWorkbookPage({ silver }: { silver: LaunchpadSilver }) {
  const ctx = useLaunchpadAnswers();
  const screen = productSalesScreens(silver).find((sc) => sc.step === "stock-take");
  const wb = screen?.workbook;
  if (!screen || !wb) return null;
  const saved = productStockTakeOf(ctx?.answers, screen.answerKey);
  const section = (id: string) => wb.sections?.find((x) => x.id === id);
  const counts = section("counts");
  const top = section("top-seller");
  const restock = section("restock");
  const cols = wb.stockColumns;
  const restockItems = saved?.restockPicked?.length
    ? [...saved.restockPicked]
    : saved?.restock
      ? saved.restock.split(",").map((x) => x.trim()).filter(Boolean)
      : [];

  return (
    <div data-product-workbook="product-stock-take">
      <PageTitle>{wb.title}</PageTitle>
      {counts ? <SectionHeading first>{counts.heading}</SectionHeading> : null}
      {saved?.rows.length && cols ? (
        <table className={"mt-1 w-full border-collapse " + WORKBOOK_BODY}>
          <thead>
            <tr className="border-b border-[#D9D1C3] text-[16px]">
              <th className="px-1.5 pb-1 text-left font-semibold">{cols.product}</th>
              <th className={HEAD_CELL}>{cols.started}</th>
              <th className={HEAD_CELL}>{cols.sold}</th>
              <th className={HEAD_CELL}>{cols.left}</th>
            </tr>
          </thead>
          <tbody>
            {saved.rows.map((row, i) => (
              <tr key={i} className="border-b border-dashed border-[#F4D5A7]">
                <td className={"px-1.5 py-1 " + WORKBOOK_ANSWER}>{row.product}</td>
                <td className={CELL}>{row.started}</td>
                <td className={CELL}>{row.sold}</td>
                <td className={CELL}>{row.leftOver}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty text={counts?.emptyFallback} />
      )}
      {top ? <SectionHeading>{top.heading}</SectionHeading> : null}
      {saved?.topSeller ? <Answer text={saved.topSeller} /> : <Empty text={top?.emptyFallback} />}
      {restock ? <SectionHeading>{restock.heading}</SectionHeading> : null}
      {restockItems.length ? (
        <ul className={"mt-1 " + WORKBOOK_BODY}>
          {restockItems.map((item, i) => (
            <li key={i} className={WORKBOOK_ANSWER}>
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <Empty text={restock?.emptyFallback} />
      )}
    </div>
  );
}

/** Workbook Level 5 "What buyers told me" page for product kits. */
export function ProductFeedbackWorkbookPage({ silver }: { silver: LaunchpadSilver }) {
  const ctx = useLaunchpadAnswers();
  const screen = productSalesScreens(silver).find((sc) => sc.step === "feedback-notes");
  const wb = screen?.workbook;
  if (!screen || !wb) return null;
  const values = fieldsOf(ctx?.answers, screen.answerKey)?.values;
  return (
    <div data-product-workbook="product-feedback">
      <PageTitle>{wb.title}</PageTitle>
      {(wb.sections ?? []).map((sec, i) => {
        const raw = values?.[sec.id];
        const text = typeof raw === "string" ? raw.trim() : "";
        return (
          <div key={sec.id}>
            <SectionHeading first={i === 0}>{sec.heading}</SectionHeading>
            {text ? <Answer text={text} /> : <Empty text={sec.emptyFallback} />}
          </div>
        );
      })}
    </div>
  );
}

/** Workbook Level 5 "My sales profit" page for product kits. */
export function ProductProfitWorkbookPage({ silver }: { silver: LaunchpadSilver }) {
  const ctx = useLaunchpadAnswers();
  const screens = productSalesScreens(silver);
  const profitScreen = screens.find((sc) => sc.step === "profit-summary");
  const cfg = profitScreen?.profitSummary;
  const wb: ProductSalesWorkbookCopy | undefined = profitScreen?.workbook;
  if (!profitScreen || !cfg) return null;

  const summary = computeProductProfit(ctx?.floors ?? [], ctx?.answers, {
    salesLogFrom: cfg.salesLogFrom,
    costsFrom: cfg.costsFrom,
    servicesFrom: cfg.servicesFrom,
  });
  const labels = wb?.profitLabels;

  return (
    <div data-product-workbook="product-profit">
      <PageTitle>{wb?.title ?? cfg.workbookTitle}</PageTitle>
      {wb?.definition ? <p className={"mb-1 " + WORKBOOK_BODY}>{wb.definition}</p> : null}
      {summary.rows.length === 0 ? (
        <Empty text={wb?.emptyFallback ?? cfg.emptyFallback} />
      ) : (
        <>
          <div className="space-y-1">
            {summary.rows.map((row, idx) => (
              <div key={row.serviceId + "-" + idx} className="border-b border-dashed border-[#F4D5A7] pb-1">
                <p className={"font-semibold " + WORKBOOK_BODY}>{row.product}</p>
                {labels ? (
                  <dl className={WORKBOOK_BODY}>
                    <div className="flex justify-between gap-3">
                      <dt>{labels.sales}</dt>
                      <dd className={WORKBOOK_ANSWER}>{moneyText(row.sales)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>
                        {labels.supplyCosts}
                        {row.estimated ? " " + cfg.estimatedTag : ""}
                      </dt>
                      <dd className={WORKBOOK_ANSWER}>{moneyText(row.supplyCost)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>{labels.profit}</dt>
                      <dd className={WORKBOOK_ANSWER}>{moneyText(row.profit)}</dd>
                    </div>
                  </dl>
                ) : null}
              </div>
            ))}
          </div>
          <div className="mt-1.5 rounded-xl border border-[#0CC1E0] bg-[#F2FBFD] px-3 py-1">
            <p className={"font-semibold " + WORKBOOK_BODY}>
              {wb?.totalProfitLabel ?? cfg.totalProfitLabel} <span className={WORKBOOK_ANSWER}>{moneyText(summary.totalProfit)}</span>
            </p>
          </div>
        </>
      )}
      {(wb?.footer ?? profitScreen.note) ? <p className={"mt-1 " + WORKBOOK_BODY}>{wb?.footer ?? profitScreen.note}</p> : null}
    </div>
  );
}
