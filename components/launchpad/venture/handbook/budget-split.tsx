"use client";

import { useSurfaceCopy } from "@/components/launchpad/venture/surface-copy";
import { useLaunchpadAnswers } from "@/components/launchpad/venture/identity/answers-context";
import { BUDGET_JARS, budgetPercents, initialBudgetMoneyMade, readBudgetSplit, splitDollars } from "@/lib/launchpad/content/budgeting/split";
import { BUDGET_SPLIT_WORKBOOK_COPY } from "@/lib/launchpad/content/budgeting/workbook";
import { formatWholeMoney } from "@/lib/dashboard/currency/format-money";
import { readCurrencyPreference } from "@/lib/dashboard/currency/currency-storage";
import { AccentLabel, WORKBOOK_ANSWER, WORKBOOK_BODY } from "@/components/launchpad/venture/handbook/paper-art";

/**
 * "My budget split" on the shared workbook page.
 * Jar percents stay the Budgeting bronze split. Dollars are Money made times those percents.
 * Money made matches Set your own split: a saved learner value, otherwise the Level 5 total.
 */
export function BudgetSplit({
  heading = BUDGET_SPLIT_WORKBOOK_COPY.title,
  percents,
}: {
  heading?: string;
  /** Jar percents. When omitted, the saved bronze split wins, then the Level 6 preset split. */
  percents?: readonly number[];
}) {
  const shares = percents ?? readBudgetSplit() ?? budgetPercents();
  const s = useSurfaceCopy();
  const ctx = useLaunchpadAnswers();
  const currency = readCurrencyPreference();
  const copy = BUDGET_SPLIT_WORKBOOK_COPY;
  const digits = initialBudgetMoneyMade(ctx?.answers).value.replace(/\D/g, "");
  const hasMoney = digits !== "";
  const total = hasMoney ? Math.min(99999, Number.parseInt(digits, 10)) : 0;
  const amounts = hasMoney ? splitDollars(total, shares) : [];
  return (
    <div data-budget-sheet="">
      <AccentLabel as="h2">{heading}</AccentLabel>
      <p className={"mt-2 " + WORKBOOK_BODY} data-budget-intro="">{copy.intro}</p>
      {hasMoney ? (
        <p className={"mt-2 " + WORKBOOK_BODY} data-money-made-playback="">
          {copy.moneyMade}: <span className={WORKBOOK_ANSWER}>{formatWholeMoney(total, currency)}</span>
        </p>
      ) : (
        <p className={"mt-2 " + WORKBOOK_BODY} data-money-made-empty="">{copy.emptyMoney}</p>
      )}
      <ul className="mt-3 flex flex-col gap-[10px]">
        {BUDGET_JARS.map((jar, index) => (
          <li key={jar.id} className="grid grid-cols-[minmax(0,1fr)_3.25rem_4.25rem] items-center gap-x-3">
            <span className="flex min-w-0 items-center gap-2.5">
              <img src={jar.icon} alt="" width={32} height={32} className="h-8 w-8 flex-none object-contain" />
              <span className={WORKBOOK_BODY}>{s.jars[jar.id]}</span>
            </span>
            <span className={"text-right " + WORKBOOK_ANSWER}>{shares[index] ?? 0}%</span>
            <span className={"text-right " + WORKBOOK_ANSWER} data-budget-amount={jar.id}>
              {hasMoney ? formatWholeMoney(amounts[index] ?? 0, currency) : ""}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 font-sans text-[14px] font-normal leading-[20px] text-[#6B7489]" data-budget-record-only="">{copy.recordOnly}</p>
    </div>
  );
}
