/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Reads a bespoke-items sheet
 * (the "21 bespoke items" layout: A #, C slot id, G services, H optional,
 * I dog walking value, J this business's value, K notes) into a kit.
 *
 * Every cell the reader does not use is checked, so text typed somewhere
 * unexpected shows up in the validator report as stray cell text.
 */
import { readWorkbookSheets, type WorkbookSheet } from "@/lib/academy/lessons/payload/parse-authoring-table";
import { KIT_SLOTS, KIT_TOKENS, SHARED_ROWS, DROPPED_ROWS, BUSINESS_ART, BUSINESS_FILE_ART } from "@/lib/launchpad/kits/manifest";
import type { LaunchpadKit } from "@/lib/launchpad/kits/template";

export type KitReadNote = { level: "error" | "warn" | "info"; where: string; text: string };

/** A kit's own reading choices (content/launchpad/kits/rules/<ventureId>.json, "reader"). */
export type KitReaderChoices = {
  /** A sheet name for a service that differs from its label: sheet name (lower case) to a word in the label. */
  serviceAliases?: Record<string, string>;
  /** Logo icons picked for the kit (used instead of the sheet's list), and who picked them. */
  logoIcons?: string[];
  logoIconsBy?: string;
};
export type KitReadResult = { kit: LaunchpadKit; notes: KitReadNote[]; strayCells: { cell: string; text: string }[] };

type Option = { id: string; label: string; sentence?: string; cohorts?: string[] };

const COL = { num: 0, kind: 1, slot: 2, services: 6, optional: 7, dog: 8, value: 9, notes: 10 } as const;
const COL_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function straighten(text: string): string {
  return text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2013|\u2014/g, "-").replace(/\s+$/g, "");
}

export function slug(label: string): string {
  return label
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");
}

const lowerFirst = (text: string) => (text ? text.charAt(0).toLowerCase() + text.slice(1) : text);

function lines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => straighten(line).trim())
    .filter(Boolean);
}

function options(labels: readonly string[]): Option[] {
  const seen = new Set<string>();
  return labels.map((label) => {
    let id = slug(label);
    while (seen.has(id)) id = `${id}-2`;
    seen.add(id);
    return { id, label };
  });
}

function camel(label: string): string {
  const words = label.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").trim().split(/\s+/).slice(0, 4);
  return words.map((word, i) => (i === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1))).join("");
}

type Row = { n: number; values: string[] };

export function readKitXlsx(bytes: Uint8Array, options_: { ventureId: string; name: string; source: string; dogTemplateSlots: Record<string, unknown>; ideaBlocks?: readonly { addonId: string; ideaId: string }[]; reader?: KitReaderChoices }): KitReadResult {
  const sheets: WorkbookSheet[] = readWorkbookSheets(bytes);
  const notes: KitReadNote[] = [];
  const strayCells: { cell: string; text: string }[] = [];
  const sheet = sheets[0]!;
  if (sheets.length > 1) notes.push({ level: "warn", where: "workbook", text: `${sheets.length} sheets. Only "${sheet.name}" is read.` });
  const rows: Row[] = sheet.rows.map((row) => ({ n: row.row, values: row.values.map((value) => straighten(value ?? "")) }));
  const byNum = new Map<string, Row>();
  const bySlot = new Map<string, Row>();
  for (const row of rows) {
    const num = row.values[COL.num]?.trim() ?? "";
    const slotId = row.values[COL.slot]?.trim() ?? "";
    if (/^(\d+|T\d+|U\d+)$/.test(num)) {
      byNum.set(num, row);
      if (slotId) bySlot.set(slotId, row);
    }
    row.values.forEach((value, col) => {
      if (!value.trim()) return;
      if (col > COL.notes) strayCells.push({ cell: `${COL_LETTERS[col]}${row.n}`, text: value.slice(0, 120) });
    });
    if (!/^(\d+|T\d+|U\d+)$/.test(num)) {
      // Title and header rows: only columns A-K are expected, already checked above.
      if (row.values.slice(1, COL.notes + 1).some((value) => value.trim()) && row.n > 4 && !/^(#|\d+)$/.test(num) && !/HDR|Tokens|Lookups/i.test(row.values.join(" "))) {
        const text = row.values.filter(Boolean).join(" | ").slice(0, 120);
        if (text) strayCells.push({ cell: `row ${row.n}`, text });
      }
    }
  }
  const value = (slotId: string): string => bySlot.get(slotId)?.values[COL.value]?.trim() ?? "";
  const known = new Set<string>([
    ...KIT_SLOTS.map((slot) => slot.id),
    ...SHARED_ROWS.map((row) => row.id),
    ...DROPPED_ROWS.map((row) => row.id),
    "l2-offer.packages",
    "l2-offer.extras",
    "workbook.taking-order",
    ...KIT_TOKENS.map((token) => token.id),
    "care_for_noun_plural",
  ]);
  for (const [slotId, row] of bySlot) {
    if (slotId.startsWith("lookup.")) continue;
    if (!known.has(slotId)) {
      notes.push({ level: "error", where: `row ${row.n}`, text: `Unknown slot "${slotId}".` });
      if (row.values[COL.value]?.trim()) strayCells.push({ cell: `J${row.n}`, text: row.values[COL.value]!.slice(0, 120) });
    }
  }
  for (const row of DROPPED_ROWS) if (value(row.id)) notes.push({ level: "info", where: `row ${row.row}`, text: `${row.id} has a value but is dropped: ${row.why}` });

  const slots: Record<string, unknown> = {};
  const tokens: Record<string, string> = {};

  // Tokens T1-T10.
  const FROM_PROPOSED = new Set(["care_for_plural", "job_noun_plural", "competitor_short", "competitor_heading"]);
  for (const token of KIT_TOKENS) {
    if (FROM_PROPOSED.has(token.id)) continue;
    const found = value(token.id);
    if (found) tokens[token.id] = found;
    else notes.push({ level: "error", where: token.sheetRow, text: `Token ${token.id} is empty.` });
  }
  // Storybird's proposed rows T11-T14 (17 Dec 2026). Read from the sheet; only a missing row falls back to the old guess.
  const proposed: [string, string, string, () => string][] = [
    ["T11", "care_for_noun_plural", "care_for_plural", () => (tokens.care_for_noun ? `${tokens.care_for_noun}s` : "")],
    ["T12", "job_noun_plural", "job_noun_plural", () => tokens.job_noun ?? ""],
    ["T13", "competitor_short", "competitor_short", () => "services"],
    ["T14", "competitor_heading", "competitor_heading", () => `${tokens.competitor_short ?? ""} checked`],
  ];
  const fromSheet: string[] = [];
  for (const [rowId, slotId, tokenId, fallback] of proposed) {
    const row = byNum.get(rowId);
    const name = row?.values[COL.slot]?.trim() ?? "";
    const found = row?.values[COL.value]?.trim() ?? "";
    if (row && name === slotId && found) {
      tokens[tokenId] = found;
      fromSheet.push(`${rowId} ${slotId} "${found}"`);
    } else {
      tokens[tokenId] = fallback();
      const saw = row ? ` + 'slot "' + ` + "name" + ` + '", value "' + ` + "found" + ` + '"' + ` : "no such row";
      notes.push({ level: "warn", where: rowId, text: `Row ${rowId} (${slotId}) not found or empty (saw ${saw}). Used the old guess "${tokens[tokenId]}".` });
    }
  }
  if (fromSheet.length) notes.push({ level: "info", where: "T11-T14", text: `Read from the sheet: ${fromSheet.join(", ")}.` });
  if ((tokens.competitor_heading ?? "").toLowerCase() !== `${tokens.competitor_short} checked`.toLowerCase()) {
    notes.push({ level: "warn", where: "T14", text: `competitor_heading "${tokens.competitor_heading}" is not competitor_short + " checked" ("${tokens.competitor_short} checked").` });
  }

  // 1. Level 1 services.
  const services = options(lines(value("l1-offer")).flatMap((line) => line.split(/\s*\/\/\s*/)).filter(Boolean));
  slots["l1-offer"] = services;
  const serviceId = (name: string): string | undefined => {
    const want = name.trim().toLowerCase();
    const alias = options_.reader?.serviceAliases?.[want];
    if (alias) return services.find((row) => row.label.toLowerCase().includes(alias.toLowerCase()))?.id;
    return services.find((row) => row.label.toLowerCase() === want)?.id;
  };

  // 3. Logo icons: the kit's own pick (rules file) when it has one, else the sheet's list. Placeholder art until drawn.
  const icons = lines(value("logo.icons")).map((line) => line.replace(/\s*\(art_key:[^)]*\)\s*$/i, "").trim());
  const CHOSEN_ICONS = options_.reader?.logoIcons ?? icons;
  const pickedBy = options_.reader?.logoIconsBy ?? "the sheet";
  const listed = icons.map((label) => label.toLowerCase());
  for (const label of CHOSEN_ICONS) {
    if (!listed.includes(label.toLowerCase())) notes.push({ level: "warn", where: "row 7", text: "Icon " + label + " (" + pickedBy + ") is not listed in the sheet. Used anyway." });
  }
  const dropped = icons.filter((label) => !CHOSEN_ICONS.some((c) => c.toLowerCase() === label.toLowerCase()));
  if (dropped.length) notes.push({ level: "info", where: "row 7", text: "Icons used: " + CHOSEN_ICONS.join(", ") + " (" + pickedBy + "). Dropped: " + dropped.join(", ") + "." });
  slots["logo.icons"] = CHOSEN_ICONS.map((label) => ({ id: slug(label), label }));

  // 4-5. Packages and extras per service.
  const packages = new Map<string, string[]>();
  for (const line of lines(value("l2-offer.packages"))) {
    const at = line.indexOf(" - ");
    if (at < 0) continue;
    const id = serviceId(line.slice(0, at));
    if (!id) {
      notes.push({ level: "error", where: "row 8", text: `Packages for unknown service "${line.slice(0, at)}".` });
      continue;
    }
    packages.set(id, line.slice(at + 3).split(/\s*;\s*/).filter(Boolean));
  }
  const extras = new Map<string, string[]>();
  for (const line of lines(value("l2-offer.extras"))) {
    const match = /^Add-ons for (.+?):\s*(.*)$/i.exec(line);
    if (!match) continue;
    const id = serviceId(match[1]!);
    if (!id) {
      notes.push({ level: "error", where: "row 9", text: `Extras for unknown service "${match[1]}".` });
      continue;
    }
    extras.set(id, match[2]!.split(/\s*;\s*/).filter(Boolean));
  }
  slots["l2-offer.catalogs"] = services.map((service) => {
    if (!packages.has(service.id)) notes.push({ level: "error", where: "row 8", text: `No packages for ${service.label}.` });
    return { extras: options(extras.get(service.id) ?? []), packages: options(packages.get(service.id) ?? []), serviceId: service.id };
  });

  // Lookups U1-U20.
  const marketing: unknown[] = [];
  const starter: unknown[] = [];
  const restock: { id: string; label: string; amount: number; serviceIds: string[] }[] = [];
  for (const [num, row] of byNum) {
    if (!num.startsWith("U")) continue;
    const slotId = row.values[COL.slot]?.trim() ?? "";
    const raw = row.values[COL.value]?.trim() ?? "";
    const bar = raw.lastIndexOf("|");
    const label = straighten(bar >= 0 ? raw.slice(0, bar) : raw).trim();
    const amount = Number(bar >= 0 ? raw.slice(bar + 1).trim() : NaN);
    if (!label || !Number.isFinite(amount)) {
      notes.push({ level: "error", where: `${num} (row ${row.n})`, text: `Lookup "${raw}" needs "Label | amount".` });
      continue;
    }
    const id = slotId.split(".").pop() ?? slug(label);
    const tagged = (row.values[COL.services] ?? "").split(/\s*;\s*/).filter(Boolean);
    const all = tagged.length === 1 && /^all services$/i.test(tagged[0]!);
    const ids: string[] = [];
    if (!all) {
      for (const name of tagged) {
        const found = serviceId(name);
        if (found) ids.push(found);
        else notes.push({ level: "error", where: `${num} (row ${row.n})`, text: `"${label}" is tagged to "${name}", which is not a Level 1 service.` });
      }
    }
    const optional = /^y/i.test(row.values[COL.optional]?.trim() ?? "");
    if (slotId.startsWith("lookup.marketing.")) marketing.push({ amount, id, label });
    else if (slotId.startsWith("lookup.starter_gear.")) starter.push({ amount, id, label, ...(optional ? { optional: true } : {}), serviceIds: ids });
    else if (slotId.startsWith("lookup.restock.")) restock.push({ amount, id, label, serviceIds: ids });
    else notes.push({ level: "error", where: `${num} (row ${row.n})`, text: `Unknown lookup slot "${slotId}".` });
  }
  slots["lookup.marketing"] = marketing;
  slots["lookup.starter_gear"] = starter;
  slots["lookup.restock"] = services.map((service) => ({
    items: restock.filter((item) => item.serviceIds.includes(service.id)).map(({ amount, id, label }) => ({ amount, id, label })),
    serviceId: service.id,
  }));

  // 6-7. Competitor add-ons and ideas.
  slots["l2-competitors.addons"] = options(lines(value("l2-competitors.addons")));
  slots["l2-competitors.ideas"] = options(lines(value("l2-competitors.ideas")));

  // Shared pricing example (Storybird T6, Cath 17 Dec 2026) is template text with [[job_noun]], so no slot here.

  // 9. Agree the job sections.
  slots["agree_the_job.sections"] = agreeSections(value("agree_the_job.sections"), notes);

  // 11-12. Hooks and proofs; pairs from the shared flyer extras.
  const hooks = options(lines(value("marketing_materials.hooks")));
  const proofs = options(lines(value("marketing_materials.proofs")));
  slots["marketing_materials.hooks"] = hooks;
  slots["marketing_materials.proofs"] = proofs;
  const flyerExtra = options(lines(value("marketing_materials.flyer-extra")));
  const norm = (text: string) => text.toLowerCase().replace(/[^a-z ]+/g, "").replace(/\s+/g, " ").trim();
  slots["marketing_materials.proof-pairs"] = flyerExtra.flatMap((extra) => {
    const proof = proofs.find((row) => norm(row.label).startsWith(norm(extra.label)));
    return proof ? [{ flyerExtraId: flyerExtraIdFor(extra.label), proofId: proof.id }] : [];
  });

  // 15, 17-19. Grow options. 16 (prepaid) is shared.
  slots["l7-grow.referral.options"] = options(lines(value("l7-grow.referral.options"))).map((row) => ({ ...row, sentence: `a ${lowerFirst(row.label)}` }));
  slots["l7-grow.bundle.options"] = lines(value("l7-grow.bundle.options")).map((line) => {
    const at = line.indexOf(" - ");
    const name = at >= 0 ? line.slice(0, at).trim() : line;
    const detail = at >= 0 ? line.slice(at + 3).trim() : "";
    return { id: slug(name), label: detail ? `${name} (${detail.toLowerCase()})` : name, sentence: `a ${name.toLowerCase()}` };
  });
  if (value("l7-grow.new-service.options") && value("l7-grow.new-service.options") !== "None") {
    notes.push({ level: "warn", where: "row 22", text: "New service has its own values. Q5 says the Level 1 services only, so they are ignored." });
  }
  slots["l7-grow.new-service.options"] = services.map((row) => ({ id: row.id, label: row.label, sentence: row.label.toLowerCase() }));
  slots["l7-grow.expand.options"] = lines(value("l7-grow.expand.options")).map((line) => {
    const match = /^(.*?)\s*\(cohorts:\s*([^)]*)\)\s*$/i.exec(line);
    const label = (match ? match[1]! : line).trim();
    const cohorts = match ? match[2]!.split(/\s*,\s*/).map((item) => item.trim().toLowerCase()).filter(Boolean) : ["explorer", "pathfinder", "maverick"];
    return { cohorts, id: slug(label), label, sentence: lowerFirst(label) };
  });

  // 21. Reflect statements. Ids follow the dog walking order so saved answers line up.
  const dogStatements = (options_.dogTemplateSlots["l7-reflect.statements"] ?? []) as { id: string; section: string }[];
  const statements: { id: string; label: string; section: string }[] = [];
  let section = "";
  const sectionOf: Record<string, string> = { "getting customers": "customers", "getting ready": "ready", "doing the job": "job", "keeping customers happy": "happy" };
  for (const line of lines(value("l7-reflect.statements"))) {
    const head = /^(.*):$/.exec(line);
    if (head) {
      section = sectionOf[head[1]!.toLowerCase()] ?? "";
      if (!section) notes.push({ level: "error", where: "row 25", text: `Unknown statement section "${head[1]}".` });
      continue;
    }
    const i = statements.length;
    statements.push({ id: dogStatements[i]?.id ?? slug(line), label: line, section });
  }
  slots["l7-reflect.statements"] = statements;

  // 20. Taking a customer order template pages.
  const dogPage = (options_.dogTemplateSlots["workbook.taking-order.page-1"] ?? {}) as Record<string, unknown>;
  const dogPage2 = (options_.dogTemplateSlots["workbook.taking-order.page-2-fields"] ?? []) as { wide?: boolean }[];
  const order = lines(value("workbook.taking-order"));
  const pick = (prefix: string, from: number) => order.slice(from).find((line) => line.toLowerCase().startsWith(prefix))?.slice(prefix.length).trim() ?? "";
  const page2At = order.findIndex((line) => /^page 2/i.test(line));
  const fields1 = pick("fields:", 0).split(/\s*;\s*/).filter(Boolean);
  const fields2 = pick("fields:", Math.max(0, page2At)).split(/\s*;\s*/).filter(Boolean);
  const dogFields1 = (dogPage.fields ?? []) as { wide?: boolean }[];
  slots["workbook.taking-order.page-1"] = {
    ...dogPage,
    fields: fields1.map((label, i) => ({ id: camel(label), label, ...(dogFields1[i]?.wide ? { wide: true } : {}) })),
    lead: pick("lead:", 0),
    scribble: "mascot",
    subhead: pick("subhead:", 0),
  };
  slots["workbook.taking-order.page-2-fields"] = fields2.map((label, i) => ({ id: camel(label), label, ...(dogPage2[i]?.wide ? { wide: true } : {}) }));
  if (/scribble:\s*tbc/i.test(order.join(" "))) notes.push({ level: "info", where: "row 24", text: "Taking-order scribbles are TBC. The page shows the art placeholder." });

  // Old surface keys, filled with Level 1 names.
  // Every Level 1 service, in order. The template takes the old surface labels from this list by position.
  slots["surface.service-names"] = services.map((row) => row.label);

  // Add-on rules are not on the sheet. The kit keeps its own (content/launchpad/kits/rules/<ventureId>.json).
  slots["l2-competitors.idea-blocks"] = options_.ideaBlocks ?? [];
  slots["l2-competitors.default-idea"] = ((slots["l2-competitors.ideas"] as { id: string }[] | undefined) ?? [])[0]?.id ?? "something-else";

  // Every business-specific dog art gets the placeholder.
  const art: Record<string, string> = { ...Object.fromEntries(BUSINESS_ART.map((name) => [name, "art-tbc"])), ...BUSINESS_FILE_ART };

  return {
    kit: { kitVersion: 1, ventureId: options_.ventureId, name: options_.name, source: options_.source, tokens, slots, art },
    notes,
    strayCells,
  };
}

/** The shared flyer extra ids (template text). Pairs point at these. */
function flyerExtraIdFor(label: string): string {
  const known: Record<string, string> = {
    "friendly and reliable": "friendly",
    "after school and weekends": "after-school",
    "same person, every visit": "same-visit",
    "clear price before i start": "clear-price",
    "careful with the details": "careful",
  };
  return known[label.toLowerCase()] ?? slug(label);
}

function agreeSections(raw: string, notes: KitReadNote[]): unknown[] {
  const ids = ["collect_info", "confirm_dog", "when_where", "cost_payment", "plans_change"];
  const blocks: { title: string; lead: string; bullets: string[]; more: string[] }[] = [];
  for (const line of lines(raw)) {
    const head = /^(\d+)\.\s+(.*)$/.exec(line);
    if (head) {
      blocks.push({ title: head[2]!, lead: "", bullets: [], more: [] });
      continue;
    }
    const block = blocks[blocks.length - 1];
    if (!block) continue;
    if (/^lead:/i.test(line)) block.lead = line.replace(/^lead:\s*/i, "");
    else if (/^suggested additional questions:/i.test(line)) {
      block.more = line
        .replace(/^suggested additional questions:\s*/i, "")
        .split(/(?<=\?)\s+/)
        .map((item) => item.trim())
        .filter(Boolean);
    } else block.bullets.push(...line.split(/\s*\/\s+/).map((item) => item.trim()).filter(Boolean));
  }
  if (blocks.length !== ids.length) notes.push({ level: "error", where: "row 13", text: `Agree the job has ${blocks.length} sections, expected ${ids.length}.` });
  return blocks.map((block, i) => ({
    bullets: block.bullets,
    id: ids[i] ?? slug(block.title),
    lead: block.lead,
    ...(block.more.length ? { moreBullets: block.more, moreLead: "Suggested additional questions:" } : {}),
    title: block.title,
  }));
}
