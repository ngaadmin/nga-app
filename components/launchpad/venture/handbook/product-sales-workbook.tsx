"use client";

import type { LaunchpadProductSalesScreen, LaunchpadSilver } from "@/lib/launchpad/content/types";
import { fieldsOf, selectionOf } from "@/lib/launchpad/content/answers";
import { moneyText } from "@/lib/launchpad/content/delivery/logic";
import { computeProductProfit } from "@/lib/launchpad/content/product-sales/profit";
import { useLaunchpadAnswers } from "@/components/launchpad/venture/identity/answers-context";
import { useSurfaceCopy } from "@/components/launchpad/venture/surface-copy";
import { AccentLabel, HandRule } from "@/components/launchpad/venture/handbook/paper-art";

const WORKBOOK_BODY = "font-sans text-[18px] font-normal leading-[26px] text-[#19347D]";
const WORKBOOK_ANSWER = "font-semibold text-[#0CC1E0]";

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

/** Workbook Level 5 "Plan your sales" page for product kits (Item 5). */
export function ProductPlanWorkbookPage({ silver }: { silver: LaunchpadSilver }) {
  const ctx = useLaunchpadAnswers();
  const s = useSurfaceCopy();
  const screens = productSalesScreens(silver);
  const checklists = screens.filter((sc) => sc.step === "checklist-pick" && sc.handbookLabel);
  const pitchScreen = screens.find((sc) => sc.step === "pitch-builder");
  const pitchText = pitchScreen ? fieldsOf(ctx?.answers, pitchScreen.answerKey)?.values?.pitch : undefined;

  return (
    <div data-product-workbook="product-plan" className="space-y-3">
      <AccentLabel as="h2">{silver.title}</AccentLabel>
      <HandRule />
      {checklists.map((sc) => {
        const picked = selectionOf(ctx?.answers, sc.answerKey)?.selected ?? [];
        const labels = picked.map((id) => sc.options?.find((o) => o.id === id)?.label ?? id).filter(Boolean);
        return (
          <div key={sc.id}>
            <AccentLabel>{sc.handbookLabel}</AccentLabel>
            {labels.length ? (
              <p className={"mt-1 " + WORKBOOK_BODY}>
                <span className={WORKBOOK_ANSWER}>{labels.join(s.list.comma)}</span>
              </p>
            ) : (
              <p className={"mt-1 " + WORKBOOK_BODY}>{s.chrome.notAnswered}</p>
            )}
          </div>
        );
      })}
      {pitchScreen && pitchScreen.handbookLabel ? (
        <div>
          <AccentLabel>{pitchScreen.handbookLabel}</AccentLabel>
          {typeof pitchText === "string" && pitchText.trim() ? (
            <p className={"mt-1 rounded-xl border border-[#DCE5F0] bg-[#F2FBFD] px-3 py-2 " + WORKBOOK_BODY}>
              <span className={WORKBOOK_ANSWER}>{pitchText.trim()}</span>
            </p>
          ) : (
            <p className={"mt-1 " + WORKBOOK_BODY}>{s.chrome.notAnswered}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Workbook Level 5 "Track your sales" Profit page for product kits (Item 8). */
export function ProductProfitWorkbookPage({ silver }: { silver: LaunchpadSilver }) {
  const ctx = useLaunchpadAnswers();
  const screens = productSalesScreens(silver);
  const profitScreen = screens.find((sc) => sc.step === "profit-summary");
  const cfg = profitScreen?.profitSummary;
  if (!profitScreen || !cfg) return null;

  const summary = computeProductProfit(ctx?.floors ?? [], ctx?.answers, {
    salesLogFrom: cfg.salesLogFrom,
    costsFrom: cfg.costsFrom,
    servicesFrom: cfg.servicesFrom,
  });

  return (
    <div data-product-workbook="product-profit" className="space-y-3">
      <AccentLabel as="h2">{cfg.workbookTitle}</AccentLabel>
      <HandRule />
      {summary.rows.length === 0 ? (
        <p className={WORKBOOK_BODY}>{cfg.emptyFallback}</p>
      ) : (
        <>
          <div className="space-y-2">
            {summary.rows.map((row, idx) => (
              <div key={row.serviceId + "-" + idx} className="border-b border-dashed border-[#F4D5A7] pb-2">
                <p className={"font-semibold " + WORKBOOK_BODY}>{row.product}</p>
                <p className={WORKBOOK_BODY}>
                  {cfg.salesLabel} <span className={WORKBOOK_ANSWER}>{moneyText(row.sales)}</span>
                  {" | "}
                  {cfg.supplyCostsLabel}{" "}
                  <span className={WORKBOOK_ANSWER}>{moneyText(row.supplyCost)}</span>
                  {row.estimated ? " " + cfg.estimatedTag : ""}
                  {" | "}
                  {cfg.profitLabel} <span className={WORKBOOK_ANSWER}>{moneyText(row.profit)}</span>
                </p>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-[#0CC1E0] bg-[#F2FBFD] px-3 py-2">
            <p className={"font-semibold " + WORKBOOK_BODY}>
              {cfg.totalProfitLabel} <span className={WORKBOOK_ANSWER}>{moneyText(summary.totalProfit)}</span>
            </p>
          </div>
        </>
      )}
      {profitScreen.note ? <p className={WORKBOOK_BODY}>{profitScreen.note}</p> : null}
    </div>
  );
}
