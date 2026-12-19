import {
  productCashCheckOf,
  productSalesLogOf,
  salesLogSplit,
  type LaunchpadAnswers,
  type ProductCashCheckAnswer,
  type ProductSalesLogAnswer,
} from "@/lib/launchpad/content/answers";

const round2 = (n: number) => Math.round(n * 100) / 100;

export const PRODUCT_SALES_LOG_KEY = "l5-product-sales-log";
export const PRODUCT_CASH_CHECK_KEY = "l5-product-cash-check";

export type ProductSalesTotals = { cashTotal: number; digitalTotal: number };

/** Cash and digital subtotals across every logged product in Log your sales. */
export function salesLogTotals(log: ProductSalesLogAnswer | undefined): ProductSalesTotals {
  let cash = 0;
  let digital = 0;
  for (const row of log?.rows ?? []) {
    const split = salesLogSplit(row);
    cash += split.cashPaid;
    digital += split.digitalPaid;
  }
  return { cashTotal: round2(cash), digitalTotal: round2(digital) };
}

/** Cash float from Summary of sales results; older Check your sales total saves fall back to starting change. */
export function cashFloatOf(check: ProductCashCheckAnswer | undefined): number {
  if (!check) return 0;
  const v = check.cashFloat ?? check.startingChange ?? 0;
  return Number.isFinite(v) ? Math.max(0, v) : 0;
}

/** Total revenue = total cash sales + total digital sales - cash float. */
export function totalRevenueOf(cashTotal: number, digitalTotal: number, cashFloat: number): number {
  return round2(cashTotal + digitalTotal - cashFloat);
}

export type ProductRevenue = ProductSalesTotals & {
  cashFloat: number;
  totalRevenue: number;
  summarySaved: boolean;
};

/**
 * Revenue figure used by See your profit, the workbook and Level 6 Money made.
 * When Summary of sales results is saved: (cash + digital from Log your sales) - cash float.
 * Otherwise: the Log your sales total.
 */
export function productRevenue(
  answers: LaunchpadAnswers | undefined,
  keys: { salesLogFrom?: string; cashCheckFrom?: string } = {},
): ProductRevenue {
  const log = productSalesLogOf(answers, keys.salesLogFrom ?? PRODUCT_SALES_LOG_KEY);
  const check = productCashCheckOf(answers, keys.cashCheckFrom ?? PRODUCT_CASH_CHECK_KEY);
  const fromLog = salesLogTotals(log);
  const cashTotal = log ? fromLog.cashTotal : (check?.totalCashSales ?? fromLog.cashTotal);
  const digitalTotal = log ? fromLog.digitalTotal : (check?.totalDigitalSales ?? fromLog.digitalTotal);
  if (check) {
    const cashFloat = cashFloatOf(check);
    return { cashTotal, digitalTotal, cashFloat, totalRevenue: totalRevenueOf(cashTotal, digitalTotal, cashFloat), summarySaved: true };
  }
  return {
    cashTotal,
    digitalTotal,
    cashFloat: 0,
    totalRevenue: round2(log?.totalPaid ?? cashTotal + digitalTotal),
    summarySaved: false,
  };
}
