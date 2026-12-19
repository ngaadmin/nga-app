/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Shared service template:
 * build it from a full payload, pull a kit's slot values out, and fill the
 * template back in from a kit. Filling the template with the dog walking kit
 * gives the dog walking payload back exactly (kits.test.ts checks this).
 */
import { KIND_VARIANTS, KIT_SLOTS, PRODUCT_L2_SLOTS, PRODUCT_L5_SLOTS, PRODUCT_M3_SLOTS, type KitSlot } from "@/lib/launchpad/kits/manifest";
import { productL2Tasks } from "@/lib/launchpad/kits/product-l2-screens";
import { productM3Bronzes } from "@/lib/launchpad/kits/product-m3-screens";
import { productL3Transform, productL5Transform, productL7Transform } from "@/lib/launchpad/kits/product-l5-l7";
import type { LaunchpadChip, LaunchpadPickerOption, LaunchpadVenturePayload } from "@/lib/launchpad/content/types";

export type LaunchpadKit = {
  kitVersion: 1;
  ventureId: string;
  /** Name kids see on the tile and in copy. */
  name: string;
  /** Where the values came from. */
  source: string;
  tokens: Record<string, string>;
  slots: Record<string, unknown>;
  /**
   * TEST COPY (MLD-83). Kit-only changes to shared template text, applied after
   * filling: each entry replaces `from` with `to` inside the string at `path`
   * ("floors[level=N]..copy.<field>"). Absent for kits that change nothing.
   */
  copyOverrides?: readonly { path: string; from: string; to: string }[];
  /** Dog walking art name to this business's art (art-tbc is the placeholder). */
  art?: Record<string, string>;
  /** TEST COPY. What the business sells. Missing means "service" (every kit so far). */
  kind?: KitKind;
  /**
   * TEST COPY (MLD-106). Product kits only: the kit's own Level 7 Grow ideas
   * (Cath-approved product Grow ideas, 19 Dec 2026). When present, they replace
   * grow.ideas on every Level 7 level-up screen after the product swaps.
   */
  productGrowIdeas?: readonly unknown[];
};

export type KitKind = "service" | "product";

export type ServiceTemplate = {
  templateVersion: 1;
  /** The payload with slot markers and [[token]] fill-ins. */
  payload: unknown;
};

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

export const SLOT_KEY = "$slot";
/** A template line that differs by kit kind: {"$kind": {"service": ..., "product": ...}, "$variant": id}. */
export const KIND_KEY = "$kind";
export const VENTURE_KEY = "{ventureId}";
const TOKEN_RE = /\[\[([A-Za-z_]+)\]\]/g;

/** Keys whose strings are ids or wiring, never learner text. */
const WIRING_KEYS = new Set([
  "id", "answerKey", "serviceId", "channelId", "scribble", "doodles", "step", "type", "floorType", "mode", "layout",
  "fallbackVentureId", "ventureId", "sectionIds", "goalLoopId", "causeKey", "causeGoalKey", "offerKey", "causePercentField",
  "flyerExtraId", "proofId", "reminderDefault", "orderFrom", "kind", "icon", "largeScribble",
]);

function isWiringKey(key: string): boolean {
  return WIRING_KEYS.has(key) || /From$/.test(key) || /(Url|Src|Download|Id|Ids)$/.test(key);
}

/** Slug-like strings are ids even under a text key. */
function looksLikeId(value: string): boolean {
  return /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/.test(value);
}

/**
 * Business words in shared copy, as dog walking writes them, turned into
 * tokens. Order matters: longer phrases first. Every replacement is the dog
 * kit's own token value, so the dog kit fills them back word for word.
 */
export const TOKEN_RULES: readonly (readonly [RegExp, string])[] = [
  [/\bmy dog walking business\b/g, "[[product_phrase]]"],
  [/\b30 minutes of dog walking\b/g, "30 minutes of [[job_noun]]"],
  [/\bwant dog walking\?/g, "want [[job_noun_plural]]?"],
  [/\bdog walking service\b/g, "[[venture_noun]]"],
  [/\bother dog walkers\b/g, "other [[competitor_noun]]"],
  [/\bWalkers checked\b/g, "[[competitor_heading]]"],
  [/\bdog walking\b/g, "[[business_type]]"],
  [/\bDog walking\b/g, "[[Business_type]]"],
  [/\bwant walks\?/g, "want [[job_noun_plural]]?"],
  [/\bowners\b/g, "[[customer_noun]]s"],
  [/\bowner\b/g, "[[customer_noun]]"],
  [/\bdogs\b/g, "[[care_for_plural]]"],
  [/\bdog\b/g, "[[care_for_noun]]"],
];

type Step = string | number;

function parsePath(path: string, ventureId: string): { root: "surface" | "screen"; screenId?: string; steps: Step[] } {
  const parts = path.replaceAll(VENTURE_KEY, ventureId).split("/");
  const head = parts.shift() ?? "";
  const steps = parts.map((part) => (/^\d+$/.test(part) ? Number(part) : part));
  if (head === "surface") return { root: "surface", steps };
  if (head.startsWith("screen:")) return { root: "screen", screenId: head.slice("screen:".length), steps };
  throw new Error(`Unknown slot path ${path}`);
}

export function findScreen(payload: Obj, screenId: string): Obj | null {
  const floors = (payload.floors ?? []) as Obj[];
  for (const floor of floors)
    for (const silver of (floor.silvers ?? []) as Obj[])
      for (const bronze of (silver.bronzes ?? []) as Obj[])
        for (const task of (bronze.tasks ?? []) as Obj[])
          for (const screen of (task.screens ?? []) as Obj[]) if (screen.id === screenId) return screen;
  return null;
}

function locate(payload: Obj, path: string, ventureId: string): { parent: Obj | Json[]; key: Step } {
  const parsed = parsePath(path, ventureId);
  let node: Json = parsed.root === "surface" ? (payload.surface as Json) : findScreen(payload, parsed.screenId!);
  if (node == null) throw new Error(`Slot path ${path} has no start.`);
  const steps = parsed.steps;
  for (let i = 0; i < steps.length - 1; i += 1) {
    const next: Json | undefined = (node as Record<string | number, Json>)[steps[i] as never];
    if (next == null || typeof next !== "object") throw new Error(`Slot path ${path} breaks at ${String(steps[i])}.`);
    node = next;
  }
  return { parent: node as Obj | Json[], key: steps[steps.length - 1]! };
}

function read(payload: Obj, path: string, ventureId: string): Json | undefined {
  const { parent, key } = locate(payload, path, ventureId);
  return (parent as Record<string | number, Json>)[key as never];
}

function write(payload: Obj, path: string, ventureId: string, value: Json): void {
  const { parent, key } = locate(payload, path, ventureId);
  (parent as Record<string | number, Json>)[key as never] = value;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function mapStrings(value: Json, fn: (text: string) => string, key = ""): Json {
  if (typeof value === "string") return isWiringKey(key) || looksLikeId(value) ? value : fn(value);
  if (Array.isArray(value)) return value.map((item) => mapStrings(item, fn, key));
  if (value && typeof value === "object") {
    if (SLOT_KEY in value) return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, fn, k)]));
  }
  return value;
}

export function tokenize(text: string): string {
  return TOKEN_RULES.reduce((out, [re, to]) => out.replace(re, to), text);
}

/** The template: slots lifted out, venture id and business words tokenized. */
export function buildServiceTemplate(payload: LaunchpadVenturePayload): ServiceTemplate {
  const ventureId = payload.ventureId;
  const out = clone(payload) as unknown as Obj;
  for (const slot of KIT_SLOTS)
    slot.paths.forEach((path, index) =>
      write(out, path, ventureId, slot.kind === "labels" ? { [SLOT_KEY]: slot.id, $index: slot.indexes?.[index] ?? index } : { [SLOT_KEY]: slot.id }),
    );
  // The icon set is keyed by venture id. Rename the kit's key and point the fallback at it.
  const icon = findScreen(out, "l1-s3-b2-t1-icon");
  if (icon && icon.iconSets && typeof icon.iconSets === "object") {
    const sets = icon.iconSets as Obj;
    icon.iconSets = Object.fromEntries(Object.entries(sets).map(([k, v]) => [k === ventureId ? VENTURE_KEY : k, v]));
    if (icon.fallbackVentureId === ventureId) icon.fallbackVentureId = VENTURE_KEY;
  }
  for (const variant of KIND_VARIANTS)
    write(out, variant.path, ventureId, { [KIND_KEY]: { service: read(out, variant.path, ventureId) ?? null, product: variant.product }, $variant: variant.id });
  out.ventureId = VENTURE_KEY;
  delete out.art;
  return { templateVersion: 1, payload: mapStrings(out, tokenize) };
}

/** A kit's slot values, read from a full payload. */
export function extractKitSlots(payload: LaunchpadVenturePayload): Record<string, unknown> {
  const src = payload as unknown as Obj;
  const slots: Record<string, unknown> = {};
  for (const slot of KIT_SLOTS) {
    const values = slot.paths.map((path) => read(src, path, payload.ventureId));
    if (slot.kind === "labels") {
      // A labels slot holds the whole list it comes from (e.g. every Level 1 service), not one entry per path.
      const fromList = slot.derivedFrom ? (slots[slot.derivedFrom] as { label?: unknown }[] | undefined) : undefined;
      const list = fromList ? fromList.map((row) => row.label) : values;
      values.forEach((value, i) => {
        const at = slot.indexes?.[i] ?? i;
        if (JSON.stringify(list[at]) !== JSON.stringify(value)) throw new Error("Slot " + slot.id + " path " + slot.paths[i] + " is not item " + (at + 1) + " of its list.");
      });
      slots[slot.id] = clone(list);
      continue;
    }
    const first = JSON.stringify(values[0]);
    values.forEach((value, i) => {
      if (JSON.stringify(value) !== first) throw new Error(`Slot ${slot.id} differs at ${slot.paths[i]}.`);
    });
    slots[slot.id] = clone(values[0]);
  }
  return slots;
}

function tokenValue(kit: LaunchpadKit, name: string): string | undefined {
  const exact = kit.tokens[name];
  if (exact !== undefined) return exact;
  const lower = name.charAt(0).toLowerCase() + name.slice(1);
  const value = kit.tokens[lower];
  if (value === undefined) return undefined;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export type FillProblem = { kind: "missing-slot" | "unfilled-token" | "missing-variant"; detail: string };

/** The template filled from a kit. Problems are listed, not thrown, so the validator can report them all. */
/** TEST COPY (MLD-83). Apply a kit's copyOverrides to the filled payload. */
function applyCopyOverrides(
  payload: Obj,
  overrides: readonly { path: string; from: string; to: string }[],
  problems: FillProblem[],
): void {
  for (const rule of overrides) {
    const match = /^floors\[level=(\d+)\]\.\.copy\.(.+)$/.exec(rule.path);
    if (!match) {
      problems.push({ kind: "missing-slot", detail: `copyOverrides path ${rule.path}` });
      continue;
    }
    const level = Number(match[1]);
    const field = match[2]!;
    let hits = 0;
    const visit = (node: unknown): void => {
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      if (!node || typeof node !== "object") return;
      const obj = node as Obj;
      const copy = obj.copy as Obj | undefined;
      if (copy && typeof copy === "object" && typeof copy[field] === "string" && (copy[field] as string).includes(rule.from)) {
        copy[field] = (copy[field] as string).replace(rule.from, rule.to);
        hits += 1;
      }
      for (const [k, v] of Object.entries(obj)) if (k !== "copy") visit(v);
    };
    for (const floor of (payload.floors ?? []) as Obj[]) if (floor.level === level) visit(floor);
    if (hits === 0) problems.push({ kind: "missing-slot", detail: `copyOverrides ${rule.path}: "${rule.from}" not found` });
  }
}

export function fillServiceTemplate(template: ServiceTemplate, kit: LaunchpadKit): { payload: LaunchpadVenturePayload; problems: FillProblem[] } {
  const problems: FillProblem[] = [];
  const fill = (value: Json, key = ""): Json => {
    if (typeof value === "string") {
      if (value === VENTURE_KEY) return kit.ventureId;
      if (isWiringKey(key)) return value;
      return value.replace(TOKEN_RE, (whole, name: string) => {
        const found = tokenValue(kit, name);
        if (found === undefined) {
          problems.push({ kind: "unfilled-token", detail: whole });
          return whole;
        }
        return found;
      });
    }
    if (Array.isArray(value)) return value.map((item) => fill(item, key));
    if (value && typeof value === "object") {
      if (KIND_KEY in value && value[KIND_KEY] && typeof value[KIND_KEY] === "object") {
        const kind: KitKind = kit.kind ?? "service";
        const variants = value[KIND_KEY] as Obj;
        const picked = variants[kind];
        if (picked == null) {
          problems.push({ kind: "missing-variant", detail: String(value.$variant ?? key) + " (" + kind + ")" });
          return fill(variants.service ?? "", key);
        }
        return fill(picked, key);
      }
      if (SLOT_KEY in value && typeof value[SLOT_KEY] === "string") {
        const id = value[SLOT_KEY] as string;
        if (!(id in kit.slots)) {
          problems.push({ kind: "missing-slot", detail: id });
          return [];
        }
        const found = kit.slots[id] as Json;
        if (typeof value.$index === "number") {
          const item = Array.isArray(found) ? found[value.$index] : undefined;
          if (item === undefined) {
            problems.push({ kind: "missing-slot", detail: `${id} ${value.$index + 1}` });
            return "";
          }
          return clone(item);
        }
        return clone(found);
      }
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k === VENTURE_KEY ? kit.ventureId : k, fill(v, k)]));
    }
    return value;
  };
  const payload = fill(clone(template.payload) as Json) as unknown as Obj;
  if (kit.copyOverrides?.length) applyCopyOverrides(payload, kit.copyOverrides, problems);
  if (kit.art && Object.keys(kit.art).length > 0) payload.art = clone(kit.art);
  if (kit.kind === "product") {
    payload.kind = "product";
    // Optional payload hook: singular/plural item names for the Page 8 sentence.
    const itemForms = kit.slots["surface.jobs.itemForms"];
    const jobsCopy = (payload.surface as Obj | undefined)?.jobs;
    if (itemForms && typeof itemForms === "object" && jobsCopy && typeof jobsCopy === "object") (jobsCopy as Obj).itemForms = clone(itemForms) as Json;
    // Level 2 Product Template two-screen swap + gate service-only availability screens.
    const missingL2 = PRODUCT_L2_SLOTS.filter((id) => {
      const val = kit.slots[id];
      if (id === "l2-product.vision.placeholders") return !val || typeof val !== "object" || Object.keys(val as object).length === 0;
      return !Array.isArray(val) || (val as unknown[]).length === 0;
    });
    for (const id of missingL2) problems.push({ kind: "missing-slot", detail: id });
    const floorsForL2 = (payload.floors ?? []) as Obj[];
    const f2 = floorsForL2.find((f) => f.level === 2);
    const l2s1 = ((f2?.silvers ?? []) as Obj[]).find((sv) => sv.id === "l2-s1");
    if (l2s1 && Array.isArray(l2s1.bronzes)) {
      const b1 = (l2s1.bronzes as Obj[]).find((b) => b.id === "l2-s1-b1");
      if (b1 && missingL2.length === 0) {
        const [taskA, taskB] = productL2Tasks({
          placeholders: kit.slots["l2-product.vision.placeholders"] as Readonly<Record<string, string>>,
          formats: kit.slots["l2-sell-formats"] as LaunchpadChip[],
          upgrades: kit.slots["l2-upgrades"] as LaunchpadChip[],
        });
        b1.tasks = [clone(taskA) as unknown as Json, clone(taskB) as unknown as Json];
      }
      const customerSc = findScreen(payload, "l2-s1-b2-t1-customers");
      if (customerSc) customerSc.hideTimes = true;
    }
    const missing = PRODUCT_M3_SLOTS.filter((id) => !Array.isArray(kit.slots[id]) || (kit.slots[id] as unknown[]).length === 0);
    for (const id of missing) problems.push({ kind: "missing-slot", detail: id });
    if (missing.length === 0) {
      const { designBronze, batchBronze } = productM3Bronzes(
        {
          designOptions: kit.slots["l3-product.design.options"] as LaunchpadPickerOption[],
          designFeature1: kit.slots["l3-product.design.feature1"] as LaunchpadPickerOption[],
          designFeature2: kit.slots["l3-product.design.feature2"] as LaunchpadPickerOption[],
          batchMethods: kit.slots["l3-product.batch.methods"] as LaunchpadPickerOption[],
          qualityChecks: kit.slots["l3-product.batch.qualityChecks"] as LaunchpadPickerOption[],
          packaging: kit.slots["l3-product.batch.packaging"] as LaunchpadPickerOption[],
        },
        kit.tokens.care_for_plural || "pieces",
      );
      const floors = (payload.floors ?? []) as Obj[];
      const f3 = floors.find((f) => f.level === 3);
      const s3 = ((f3?.silvers ?? []) as Obj[]).find((sv) => sv.id === "l3-s3");
      if (s3 && Array.isArray(s3.bronzes)) {
        s3.bronzes = [clone(designBronze) as unknown as Json, ...s3.bronzes, clone(batchBronze) as unknown as Json];
      }
    }
    // Level 3 product updates (Agree the order, exclude l3-s1-b3, Finishing up a sale)
    productL3Transform(payload);
    // Level 5 Separate Product Branch (3 Silvers, 9 Bronzes, 11 screens)
    productL5Transform(payload, kit.tokens.business_type || "handmade products", kit.slots["l5-product.restock.categories"]);
    // Level 7 product swaps (Reflect/Improve/Grow)
    productL7Transform(payload);
    // Product kit's own Grow ideas (MLD-106), after the product swaps so they win.
    if (Array.isArray(kit.productGrowIdeas) && kit.productGrowIdeas.length > 0) {
      const f7 = ((payload.floors ?? []) as Obj[]).find((f) => f.level === 7);
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
          node.forEach(visit);
          return;
        }
        if (!node || typeof node !== "object") return;
        const obj = node as Obj;
        const grow = obj.grow as Obj | undefined;
        if (grow && typeof grow === "object" && Array.isArray(grow.ideas)) grow.ideas = clone(kit.productGrowIdeas) as Json;
        for (const v of Object.values(obj)) visit(v);
      };
      if (f7) visit(f7);
    }
  }
  return { payload: payload as unknown as LaunchpadVenturePayload, problems };
}

export function kitSlot(id: string): KitSlot | undefined {
  return KIT_SLOTS.find((slot) => slot.id === id);
}
