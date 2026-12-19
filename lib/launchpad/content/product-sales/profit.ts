import type { LaunchpadFloor, LaunchpadKnowYourCostScreen } from "@/lib/launchpad/content/types";
import { costsOf, productSalesLogOf, type LaunchpadAnswers } from "@/lib/launchpad/content/answers";
import { chosenServices, offerOptions, serviceTotal } from "@/lib/launchpad/content/know-your-cost/logic";

const round2 = (n: number) => Math.round(n * 100) / 100;

export type SupplyOption = { id: string; label: string };

export type ProductProfitRow = {
  product: string;
  serviceId: string;
  qty: number;
  sales: number;
  unitCost: number;
  supplyCost: number;
  profit: number;
  estimated: boolean;
};

export type ProductProfitSummary = {
  rows: readonly ProductProfitRow[];
  totalSales: number;
  totalSupplyCost: number;
  totalProfit: number;
};

function findCostScreen(floors: readonly LaunchpadFloor[], answerKey: string): LaunchpadKnowYourCostScreen | undefined {
  for (const floor of floors) {
    for (const silver of floor.silvers) {
      for (const bronze of silver.bronzes) {
        for (const task of bronze.tasks) {
          for (const screen of task.screens) {
            if (screen.type === "know-your-cost" && screen.answerKey === answerKey) return screen;
          }
        }
      }
    }
  }
  return undefined;
}

function slugId(label: string, fallback: string): string {
  const s = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return s && /^[a-z0-9][a-z0-9_-]*$/.test(s) ? s : fallback;
}

/**
 * Deduplicated per-piece supply labels from Level 2 Know your cost (ongoing)
 * for the learner's chosen Level 1 products. Falls back to the kit payload's
 * ongoing lines when l2-costs has not been saved yet.
 */
export function restockSupplyOptions(
  floors: readonly LaunchpadFloor[],
  answers: LaunchpadAnswers | undefined,
  keys: { costsFrom?: string; servicesFrom?: string },
): SupplyOption[] {
  const chosenIds = new Set(
    keys.servicesFrom ? chosenServices(floors, answers, keys.servicesFrom).map((s) => s.id) : [],
  );
  const seen = new Set<string>();
  const out: SupplyOption[] = [];
  const push = (id: string, label: string) => {
    const clean = label.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ id: slugId(id || clean, `supply-${out.length + 1}`), label: clean });
  };

  if (keys.costsFrom) {
    const saved = costsOf(answers, keys.costsFrom);
    if (saved?.ongoing.length) {
      const matching = chosenIds.size ? saved.ongoing.filter((g) => chosenIds.has(g.serviceId)) : saved.ongoing;
      const source = matching.length ? matching : saved.ongoing;
      for (const group of source) {
        for (const line of group.lines) push(line.id, line.label);
      }
      if (out.length) return out;
    }

    const costScreen = findCostScreen(floors, keys.costsFrom);
    if (costScreen?.ongoing.length) {
      const matching = chosenIds.size
        ? costScreen.ongoing.filter((g) => chosenIds.has(g.serviceId))
        : costScreen.ongoing;
      const source = matching.length ? matching : costScreen.ongoing;
      for (const group of source) {
        for (const item of group.items) push(item.id, item.label);
      }
    }
  }
  return out;
}

/**
 * Per-product and overall profit breakdown from Log your sales + Level 2 Know your cost.
 * Products matching a Level 1 offer label use that product's exact Level 2 per-unit cost;
 * extra products added on sales day use the average per-unit cost across the learner's
 * Level 2 products and are marked `estimated: true`.
 */
export function computeProductProfit(
  floors: readonly LaunchpadFloor[],
  answers: LaunchpadAnswers | undefined,
  keys: { salesLogFrom: string; costsFrom: string; servicesFrom: string },
): ProductProfitSummary {
  const log = productSalesLogOf(answers, keys.salesLogFrom);
  if (!log || log.rows.length === 0) {
    return { rows: [], totalSales: 0, totalSupplyCost: 0, totalProfit: 0 };
  }

  const unitCostByService = new Map<string, number>();
  const savedCosts = costsOf(answers, keys.costsFrom);
  if (savedCosts?.ongoing.length) {
    for (const group of savedCosts.ongoing) {
      unitCostByService.set(group.serviceId, serviceTotal(group.lines));
    }
  }
  const costScreen = findCostScreen(floors, keys.costsFrom);
  if (costScreen?.ongoing.length) {
    for (const group of costScreen.ongoing) {
      if (!unitCostByService.has(group.serviceId)) {
        unitCostByService.set(group.serviceId, serviceTotal(group.items));
      }
    }
  }

  const options = offerOptions(floors, keys.servicesFrom);
  const byLabel = new Map<string, { serviceId: string; unitCost: number }>();
  for (const opt of options) {
    const unit = unitCostByService.get(opt.id);
    if (unit !== undefined) {
      byLabel.set(opt.label.trim().toLowerCase(), { serviceId: opt.id, unitCost: unit });
    }
  }

  const chosen = chosenServices(floors, answers, keys.servicesFrom);
  const chosenCosts = chosen
    .map((s) => unitCostByService.get(s.id))
    .filter((n): n is number => typeof n === "number" && Number.isFinite(n));
  const allCosts = [...unitCostByService.values()].filter((n) => Number.isFinite(n));
  const pool = chosenCosts.length ? chosenCosts : allCosts;
  const avgUnitCost = pool.length ? round2(pool.reduce((a, b) => a + b, 0) / pool.length) : 0;

  const rows: ProductProfitRow[] = log.rows.map((row, idx) => {
    const match = byLabel.get(row.product.trim().toLowerCase());
    const unitCost = match ? match.unitCost : avgUnitCost;
    const estimated = !match;
    const supplyCost = round2(row.qty * unitCost);
    const profit = round2(row.totalPaid - supplyCost);
    return {
      product: row.product,
      serviceId: match ? match.serviceId : slugId(row.product, `extra-${idx + 1}`),
      qty: row.qty,
      sales: row.totalPaid,
      unitCost,
      supplyCost,
      profit,
      estimated,
    };
  });

  const totalSales = round2(rows.reduce((s, r) => s + r.sales, 0));
  const totalSupplyCost = round2(rows.reduce((s, r) => s + r.supplyCost, 0));
  const totalProfit = round2(rows.reduce((s, r) => s + r.profit, 0));
  return { rows, totalSales, totalSupplyCost, totalProfit };
}
