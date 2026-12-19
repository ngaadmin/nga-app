import type { LaunchpadFloor, LaunchpadKnowYourCostScreen } from "@/lib/launchpad/content/types";
import {
  costsOf,
  productSalesLogOf,
  productSupplyCostsOf,
  type LaunchpadAnswers,
} from "@/lib/launchpad/content/answers";
import { productRevenue } from "@/lib/launchpad/content/product-sales/revenue";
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
  /** Row index in Log your sales, used to match a supply cost the learner changed. */
  index: number;
  /** The supply cost worked out from Level 2 costs x units sold, before any change. */
  estimatedSupplyCost: number;
  /** True when the learner changed this row's supply cost on See your profit. */
  overridden: boolean;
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

const SUPPLY_STOP_WORDS = new Set(["and", "the", "with", "for", "from", "plus", "set", "pack"]);

/** Lowercase word stems (3+ letters, singular) used to match product names to kit presets. */
export function supplyMatchWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3 && !SUPPLY_STOP_WORDS.has(w))
    .map((w) => (w.endsWith("ies") && w.length > 4 ? w.slice(0, -3) + "y" : w.endsWith("s") && !w.endsWith("ss") && w.length > 3 ? w.slice(0, -1) : w));
}

/**
 * Section 2 restock tick list: the learner's Level 2 supplies for their Level 1 picks, plus
 * supplies inherited for products logged in Log your sales that were not Level 1 picks.
 * A logged product inherits a preset product's ongoing supplies when their names share a
 * significant word, and any preset supply line whose label shares a significant word.
 * A logged product that matches nothing adds nothing.
 */
export function restockSupplyOptionsWithLogged(
  floors: readonly LaunchpadFloor[],
  answers: LaunchpadAnswers | undefined,
  keys: { costsFrom?: string; servicesFrom?: string; salesLogFrom?: string },
): SupplyOption[] {
  const out = restockSupplyOptions(floors, answers, keys);
  if (!keys.costsFrom || !keys.salesLogFrom) return out;
  const log = productSalesLogOf(answers, keys.salesLogFrom);
  if (!log?.rows.length) return out;

  const options = keys.servicesFrom ? offerOptions(floors, keys.servicesFrom) : [];
  const knownLabels = new Set(options.map((o) => o.label.trim().toLowerCase()));
  const extraNames = log.rows.map((r) => r.product.trim()).filter((n) => n && !knownLabels.has(n.toLowerCase()));
  if (!extraNames.length) return out;

  const costScreen = findCostScreen(floors, keys.costsFrom);
  const saved = costsOf(answers, keys.costsFrom);
  const groups: { serviceId: string; lines: { id: string; label: string }[] }[] = [];
  for (const g of costScreen?.ongoing ?? []) groups.push({ serviceId: g.serviceId, lines: g.items.map((i) => ({ id: i.id, label: i.label })) });
  for (const g of saved?.ongoing ?? []) {
    if (!groups.some((x) => x.serviceId === g.serviceId)) groups.push({ serviceId: g.serviceId, lines: g.lines.map((l) => ({ id: l.id, label: l.label })) });
  }

  const seen = new Set(out.map((o) => o.label.trim().toLowerCase()));
  const push = (id: string, label: string) => {
    const clean = label.trim();
    if (!clean || seen.has(clean.toLowerCase())) return;
    seen.add(clean.toLowerCase());
    out.push({ id: slugId(id || clean, `supply-${out.length + 1}`), label: clean });
  };

  for (const name of extraNames) {
    const words = new Set(supplyMatchWords(name));
    if (!words.size) continue;
    for (const opt of options) {
      if (!supplyMatchWords(opt.label).some((w) => words.has(w))) continue;
      const group = groups.find((g) => g.serviceId === opt.id);
      for (const line of group?.lines ?? []) push(line.id, line.label);
    }
    for (const group of groups) {
      for (const line of group.lines) {
        if (supplyMatchWords(line.label).some((w) => words.has(w))) push(line.id, line.label);
      }
    }
  }
  return out;
}

type OngoingGroup = { serviceId: string; lines: { id: string; label: string }[] };

/** Every Level 2 ongoing supply group in the kit payload, plus saved groups for products not in the payload. */
function kitOngoingGroups(
  floors: readonly LaunchpadFloor[],
  answers: LaunchpadAnswers | undefined,
  costsFrom: string,
): OngoingGroup[] {
  const costScreen = findCostScreen(floors, costsFrom);
  const saved = costsOf(answers, costsFrom);
  const groups: OngoingGroup[] = [];
  for (const g of costScreen?.ongoing ?? []) groups.push({ serviceId: g.serviceId, lines: g.items.map((i) => ({ id: i.id, label: i.label })) });
  for (const g of saved?.ongoing ?? []) {
    if (!groups.some((x) => x.serviceId === g.serviceId)) groups.push({ serviceId: g.serviceId, lines: g.lines.map((l) => ({ id: l.id, label: l.label })) });
  }
  return groups;
}

/**
 * Products from Log your sales, stock take Section 1, or an earlier saved stock take that are
 * not a kit Level 1 product and share no significant word with a kit product or a kit Level 2
 * ongoing supply. These are the "unknown" products that get the categorized supplies toggle.
 */
export function unknownRestockProducts(
  floors: readonly LaunchpadFloor[],
  answers: LaunchpadAnswers | undefined,
  keys: { costsFrom?: string; servicesFrom?: string; salesLogFrom?: string },
  extraProductNames: readonly string[] = [],
): string[] {
  const names = [
    ...(keys.salesLogFrom ? (productSalesLogOf(answers, keys.salesLogFrom)?.rows ?? []).map((r) => r.product) : []),
    ...extraProductNames,
  ]
    .map((n) => n.trim())
    .filter(Boolean);
  if (!names.length) return [];
  const options = keys.servicesFrom ? offerOptions(floors, keys.servicesFrom) : [];
  const groups = keys.costsFrom ? kitOngoingGroups(floors, answers, keys.costsFrom) : [];
  const kitWords = new Set<string>();
  for (const o of options) for (const w of supplyMatchWords(o.label)) kitWords.add(w);
  for (const g of groups) for (const l of g.lines) for (const w of supplyMatchWords(l.label)) kitWords.add(w);
  const knownLabels = new Set(options.map((o) => o.label.trim().toLowerCase()));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of names) {
    const key = name.toLowerCase();
    if (seen.has(key) || knownLabels.has(key)) continue;
    seen.add(key);
    if (supplyMatchWords(name).some((w) => kitWords.has(w))) continue;
    out.push(name);
  }
  return out;
}

export type RestockSupplyGroup = { label: string; supplies: SupplyOption[] };

/**
 * All kit Level 2 ongoing supplies (the full catalog, not just the learner's picks), grouped by the
 * payload's material categories. Supplies no category names go in the "other" group.
 */
export function kitRestockSupplyGroups(
  floors: readonly LaunchpadFloor[],
  answers: LaunchpadAnswers | undefined,
  keys: { costsFrom?: string },
  categories: readonly { label: string; supplies: readonly string[] }[] | undefined,
  otherLabel: string | undefined,
  extraLabels: readonly string[] = [],
): RestockSupplyGroup[] {
  if (!keys.costsFrom) return [];
  const all: SupplyOption[] = [];
  const seen = new Set<string>();
  const push = (id: string, label: string) => {
    const clean = label.trim();
    if (!clean || seen.has(clean.toLowerCase())) return;
    seen.add(clean.toLowerCase());
    all.push({ id: slugId(id || clean, "supply-" + (all.length + 1)), label: clean });
  };
  for (const g of kitOngoingGroups(floors, answers, keys.costsFrom)) for (const l of g.lines) push(l.id, l.label);
  for (const l of extraLabels) push(l, l);
  const used = new Set<string>();
  const out: RestockSupplyGroup[] = [];
  for (const c of categories ?? []) {
    const wanted = new Set(c.supplies.map((x) => x.trim().toLowerCase()));
    const supplies = all.filter((s) => wanted.has(s.label.toLowerCase()) && !used.has(s.label.toLowerCase()));
    for (const s of supplies) used.add(s.label.toLowerCase());
    if (supplies.length) out.push({ label: c.label, supplies });
  }
  const rest = all.filter((s) => !used.has(s.label.toLowerCase()));
  if (rest.length) out.push({ label: otherLabel ?? "", supplies: rest });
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
      index: idx,
      estimatedSupplyCost: supplyCost,
      overridden: false,
    };
  });

  const totalSales = round2(rows.reduce((s, r) => s + r.sales, 0));
  const totalSupplyCost = round2(rows.reduce((s, r) => s + r.supplyCost, 0));
  // Total profit starts from Total revenue on Summary of sales results (cash + digital - cash float),
  // or the Log your sales total when that screen is not saved yet.
  const revenue = productRevenue(answers, { salesLogFrom: keys.salesLogFrom });
  const totalProfit = round2(revenue.totalRevenue - totalSupplyCost);
  return { rows, totalSales, totalSupplyCost, totalProfit };
}

/** Answer key holding supply costs the learner changed on See your profit. */
export const PRODUCT_SUPPLY_COSTS_KEY = "l5-product-supply-costs";

const sameProduct = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Applies supply costs the learner changed on See your profit. An override only counts while the
 * same product still sits in the same Log your sales row, so a changed sales log falls back to
 * the estimate instead of moving a cost onto a different product.
 */
export function applySupplyCostOverrides(
  summary: ProductProfitSummary,
  answers: LaunchpadAnswers | undefined,
  key: string = PRODUCT_SUPPLY_COSTS_KEY,
): ProductProfitSummary {
  const saved = productSupplyCostsOf(answers, key);
  if (!saved || saved.rows.length === 0) return summary;
  const rows = summary.rows.map((row) => {
    const hit = saved.rows.find((o) => o.index === row.index && sameProduct(o.product, row.product));
    if (!hit) return row;
    const supplyCost = round2(hit.supplyCost);
    return { ...row, supplyCost, profit: round2(row.sales - supplyCost), overridden: true };
  });
  const totalSupplyCost = round2(rows.reduce((s, r) => s + r.supplyCost, 0));
  const revenueBase = round2(summary.totalProfit + summary.totalSupplyCost);
  return { rows, totalSales: summary.totalSales, totalSupplyCost, totalProfit: round2(revenueBase - totalSupplyCost) };
}

/** See your profit figures with the learner's changed supply costs applied (screen, workbook, later levels). */
export function computeProductProfitWithOverrides(
  floors: readonly LaunchpadFloor[],
  answers: LaunchpadAnswers | undefined,
  keys: { salesLogFrom: string; costsFrom: string; servicesFrom: string },
): ProductProfitSummary {
  return applySupplyCostOverrides(computeProductProfit(floors, answers, keys), answers);
}
