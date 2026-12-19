/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Kit validator. Fills the
 * shared template from a kit and reports what a reviewer needs to see:
 * missing or unknown slots, leftover dog words in learner text, unfilled
 * tokens, lookups tied to no service, art that is still a placeholder, and
 * stray cell text from the sheet.
 */
import { checkLaunchpadVenturePayload } from "@/lib/launchpad/content/check-payload";
import { PLACEHOLDER_LOGO_ICON_IDS } from "@/lib/launchpad/content/identity";
import { REFERENCE_KIT_ID } from "@/lib/launchpad/kits/registry";
import { withoutAllowed, wordPattern, type KitWordSet } from "@/lib/launchpad/kits/business-word-check";
import { BUSINESS_ART, BUSINESS_FILE_ART, KIT_SLOTS, KIT_TOKENS, PRODUCT_L2_SLOTS, PRODUCT_L5_SLOTS, PRODUCT_M3_SLOTS } from "@/lib/launchpad/kits/manifest";
import type { KitReadResult } from "@/lib/launchpad/kits/read-kit-xlsx";
import { fillServiceTemplate, findScreen, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import type { LaunchpadVenturePayload } from "@/lib/launchpad/content/types";

export type KitFinding = { level: "error" | "warn" | "info"; check: string; where: string; text: string };

export type KitValidation = {
  ok: boolean;
  payload: LaunchpadVenturePayload;
  findings: KitFinding[];
  /** Learner-visible strings with another kit's business words. */
  dogWords: { path: string; text: string }[];
  placeholders: { what: string; where: string; shows: string }[];
};

/** One regex for every other kit's business words (from their word sets). */
export function foreignWordRe(otherKits: readonly KitWordSet[]): RegExp | null {
  const parts = otherKits.flatMap((kit) => kit.words.map((word) => wordPattern(word).source));
  return parts.length ? new RegExp(parts.join("|"), "i") : null;
}

const WIRING = /^(id|answerKey|serviceId|channelId|scribble|doodles|step|type|floorType|mode|layout|fallbackVentureId|ventureId|sectionIds|kind|icon|largeScribble|reminderDefault)$|From$|(Url|Src|Download|Id|Ids)$/;

function visibleStrings(value: unknown, path: string, out: { path: string; text: string }[], key = ""): void {
  if (typeof value === "string") {
    if (!WIRING.test(key) && !/^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/.test(value) && !value.startsWith("/") && !value.startsWith("http")) out.push({ path, text: value });
    return;
  }
  if (Array.isArray(value)) value.forEach((item, i) => visibleStrings(item, `${path}[${i}]`, out, key));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) visibleStrings(v, path ? `${path}.${k}` : k, out, k);
}

/** Runtime fill-ins the screens replace themselves ({service}, {date} and so on). */
function placeholdersIn(value: unknown): Set<string> {
  const found = new Set<string>();
  const all: { path: string; text: string }[] = [];
  visibleStrings(value, "", all);
  for (const row of all) for (const match of row.text.matchAll(/\{[A-Za-z_-]+\}/g)) found.add(match[0]);
  return found;
}

export function validateKit(template: ServiceTemplate, kit: LaunchpadKit, read?: KitReadResult, otherKits: readonly KitWordSet[] = []): KitValidation {
  const findings: KitFinding[] = [];
  const add = (level: KitFinding["level"], check: string, where: string, text: string) => findings.push({ level, check, where, text });

  // Slots.
  const manifestIds = new Set<string>([...KIT_SLOTS.map((slot) => slot.id), ...(kit.kind === "product" ? [...PRODUCT_L2_SLOTS, ...PRODUCT_M3_SLOTS, ...PRODUCT_L5_SLOTS, "surface.jobs.itemForms"] : [])]);
  if ("surface.jobs.itemForms" in kit.slots) {
    const forms = kit.slots["surface.jobs.itemForms"];
    const ok = !!forms && typeof forms === "object" && !Array.isArray(forms) && Object.values(forms as Record<string, unknown>).every((f) => !!f && typeof f === "object" && typeof (f as { one?: unknown }).one === "string" && typeof (f as { many?: unknown }).many === "string");
    if (!ok) add("error", "bad slot", "surface.jobs.itemForms", "surface.jobs.itemForms must map item ids to { one, many } text.");
  }
  for (const slot of KIT_SLOTS) if (!(slot.id in kit.slots)) add("error", "missing slot", slot.id, `Kit has no value for ${slot.id} (sheet row ${slot.sheetRows.join(", ")}).`);
  for (const id of Object.keys(kit.slots)) if (!manifestIds.has(id)) add("error", "unknown slot", id, `Kit has ${id}, which is not in the manifest.`);
  for (const slot of KIT_SLOTS) {
    const value = kit.slots[slot.id];
    if (Array.isArray(value) && value.length === 0 && slot.kind !== "pairs") add("error", "empty slot", slot.id, `${slot.id} is empty.`);
    if (slot.derivedFrom) add("info", "derived slot", slot.id, `Filled from ${slot.derivedFrom}.`);
  }

  // Add-on rules point at this kit's own add-ons and ideas.
  const ids = (slot: string) => new Set(((kit.slots[slot] as { id?: string }[] | undefined) ?? []).map((row) => row.id));
  const addonIds = ids("l2-competitors.addons");
  const ideaIds = ids("l2-competitors.ideas");
  for (const pair of (kit.slots["l2-competitors.idea-blocks"] as { addonId: string; ideaId: string }[] | undefined) ?? []) {
    if (!addonIds.has(pair.addonId)) add("error", "add-on rule", pair.addonId, "Add-on rule names an add-on this kit does not have.");
    if (!ideaIds.has(pair.ideaId)) add("error", "add-on rule", pair.ideaId, "Add-on rule names an idea this kit does not have.");
  }

  const defaultIdea = kit.slots["l2-competitors.default-idea"];
  if (typeof defaultIdea === "string" && !ideaIds.has(defaultIdea)) add("error", "add-on rule", defaultIdea, "The starting idea is not one of this kit's ideas.");

  // Fill.
  const { payload, problems } = fillServiceTemplate(template, kit);
  for (const problem of problems) add("error", problem.kind, problem.detail, problem.kind === "unfilled-token" ? `Token ${problem.detail} has no value.` : problem.kind === "missing-variant" ? `Template line ${problem.detail} has no wording for this kind of business yet.` : `Slot ${problem.detail} has no value.`);
  for (const token of KIT_TOKENS) {
    const used = JSON.stringify(template.payload).match(new RegExp(`\\[\\[${token.id}\\]\\]`, "i"));
    if (!kit.tokens[token.id]) add("error", "missing token", token.id, `Token ${token.id} (sheet ${token.sheetRow}) is empty.`);
    else if (!used) add("info", "unused token", token.id, `"${kit.tokens[token.id]}" is not used by the template.`);
  }

  // Shape.
  const check = checkLaunchpadVenturePayload(payload, kit.ventureId);
  if (!check.ok) add("error", "payload check", "checkLaunchpadVenturePayload", check.reason);

  // Leftover tokens and placeholders.
  const strings: { path: string; text: string }[] = [];
  visibleStrings(payload, "", strings);
  const runtime = new Set([...placeholdersIn(template.payload), "{l1_offer_list}", "{current}", "{total}", "{diff}"]);
  for (const row of strings) {
    for (const match of row.text.matchAll(/\[\[[A-Za-z_]+\]\]/g)) add("error", "unfilled token", row.path, `${match[0]} in "${row.text}"`);
    for (const match of row.text.matchAll(/\{[A-Za-z_-]+\}/g)) if (!runtime.has(match[0])) add("error", "unfilled token", row.path, `Unknown fill-in ${match[0]} in "${row.text}"`);
  }

  // Other kits' words (skip the Level Up expand list, where another business is a real option).
  const foreign = foreignWordRe(otherKits.filter((other) => other.ventureId !== kit.ventureId));
  const dogWords = foreign ? strings.filter((row) => foreign.test(withoutAllowed(row.text, otherKits)) && !/grow\.ideas\[4\]\.options\[\d+\]\.(label|sentence)$/.test(row.path)) : [];
  for (const row of dogWords) add("error", "other business word", row.path, row.text);

  // Assets: a kit's art and every file path in its payload stay in shared folders or its own folder.
  const assetOwner = (value: string) => /\/launchpad\/kits\/([^/]+)\//.exec(value)?.[1];
  for (const [key, value] of Object.entries(kit.art ?? {})) {
    const owner = assetOwner(value);
    if (owner && owner !== kit.ventureId) add("error", "other business art", key, key + " points at " + owner + "'s file " + value + ".");
  }
  const allStrings: string[] = [];
  const collect = (value: unknown) => {
    if (typeof value === "string") allStrings.push(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };
  collect(payload);
  for (const value of allStrings) {
    const owner = assetOwner(value);
    if (owner && owner !== kit.ventureId) add("error", "other business art", value, "The payload points at " + owner + "'s file.");
  }

  // Lookups tied to services.
  const offer = (kit.slots["l1-offer"] ?? []) as { id: string; label: string }[];
  const serviceIds = new Set(offer.map((row) => row.id));
  const gear = (kit.slots["lookup.starter_gear"] ?? []) as { id: string; label: string; serviceIds?: string[] }[];
  for (const item of gear) {
    for (const id of item.serviceIds ?? []) if (!serviceIds.has(id)) add("error", "lookup tag", item.id, `"${item.label}" is tied to ${id}, which is not a Level 1 service.`);
    if (!item.serviceIds?.length) add("error", "lookup tag", item.id, `"${item.label}" is tied to no service.`);
  }
  for (const service of offer) {
    if (!gear.some((item) => item.serviceIds?.includes(service.id))) add("warn", "lookup tag", service.id, `${service.label} has no starter gear.`);
    const restock = ((kit.slots["lookup.restock"] ?? []) as { serviceId: string; items: unknown[] }[]).find((row) => row.serviceId === service.id);
    if (!restock?.items.length) add("warn", "lookup tag", service.id, `${service.label} has no restock items.`);
  }
  const catalogs = (kit.slots["l2-offer.catalogs"] ?? []) as { serviceId: string }[];
  for (const row of catalogs) if (!serviceIds.has(row.serviceId)) add("error", "lookup tag", row.serviceId, "Catalog for a service that is not in Level 1.");

  // Business-specific image assets (Storybird's list, 17 Dec 2026). One row per asset; files with an A4 and a Letter size count once.
  const placeholders: KitValidation["placeholders"] = [];
  const icons = (kit.slots["logo.icons"] ?? []) as { id: string; label: string }[];
  for (const icon of icons) {
    if ((PLACEHOLDER_LOGO_ICON_IDS as readonly string[]).includes(icon.id)) {
      placeholders.push({ what: "Logo icon \"" + icon.label + "\"", where: "Level 1 > Build your identity > Design your logo (icon step, l1-s3-b2-t1-icon); also every logo shown in the workbook and on the tile badge", shows: icon.label + " glyph, white on the logo color (placeholder: dashed ring with the letter " + icon.label.charAt(0) + ")" });
    } else if (!icons.length) add("error", "missing art", icon.id, "No icon.");
  }
  const art = kit.art ?? {};
  for (const name of BUSINESS_ART) {
    if (!art[name] || art[name] === "art-tbc") placeholders.push({ what: name + " doodle (art role " + name + ")", where: ART_PLACES[name] ?? "unknown", shows: ART_SHOWS[name] ?? name });
  }
  for (const [key, file] of Object.entries(BUSINESS_FILE_ART)) {
    if (!art[key] || art[key] === file) placeholders.push({ what: FILE_ART[key]!.what, where: FILE_ART[key]!.where, shows: FILE_ART[key]!.shows + " (placeholder: " + file + ")" });
  }
  if (kit.ventureId !== REFERENCE_KIT_ID) {
    placeholders.push({ what: "Shop-front tile (public/launchpad/shopfront/web/" + kit.ventureId + "-256.png, locked/" + kit.ventureId + ".png)", where: "Launchpad home, the " + kit.name + " business tile", shows: "Existing tile art, reused as is. Not a placeholder; counted as business-specific." });
  }
  const icon = findScreen(payload as never, "l1-s3-b2-t1-icon") as { iconSets?: Record<string, unknown> } | null;
  if (!icon?.iconSets?.[kit.ventureId]) add("error", "missing art", "logo.icons", "The logo picker has no icon set for this venture.");

  // Sheet.
  for (const note of read?.notes ?? []) add(note.level, "sheet", note.where, note.text);
  for (const cell of read?.strayCells ?? []) add("warn", "stray cell text", cell.cell, cell.text);

  return { ok: !findings.some((row) => row.level === "error"), payload, findings, dogWords, placeholders };
}

/**
 * Where each dog walking art appears (5faef6fa). A kit that swaps it to
 * art-tbc shows the placeholder in each place.
 */
/** Where each business art role shows (Storybird's business-specific image list, 17 Dec 2026). */
export const ART_PLACES: Record<string, string> = {
  motif: "Workbook: small heading doodle on workbook pages and margin doodles (rhythm set); Level 4 marketing sheet flyer pin; Level 2 > Decide what to sell extras corner; Level 5 > Get ready for the job (l5-s2-b1) and Record the job (l5-s3-b1); pinned on the Level 2 typical week, Level 3 practice run and Level 4 flyer pages; Level 7 growth plan page",
  "motif-long": "Workbook: margin doodles (rhythm set); pinned on the Level 2 pricing, Level 3 practice run and Level 5 wrap-up pages; Level 5 > Wrap up the job (l5-s2-b2)",
  "motif-pack": "Workbook: margin doodles (rhythm set); pinned on the Level 3 practice run and Level 5 ready pages; Level 5 > Get ready for the job (l5-s2-b1)",
  mascot: "Level 4 > Templates > Taking a customer order, page 1 scribble (surface.templates.pages[0].scribble); Level 7 workbook page What went well (weekly focus large scribble)",
  trail: "Level 2 workbook pages Decide what to sell / Know who your customers are; Level 4 workbook page Where I'll use my channels",
  kit: "Level 3 Getting Ready workbook page (ready-a: Getting Ready, delivery plan, wrap-up plan)",
};

/** What each business art role should show for a new kit. */
export const ART_SHOWS: Record<string, string> = {
  motif: "Small decoration that suits the business (the kit's own motif)",
  "motif-long": "Second small decoration that suits the business (a tool or similar)",
  "motif-pack": "Third small decoration (a small pack or bundle of the business's things)",
  mascot: "Large friendly doodle for the business (the token workbook_scribble describes it)",
  trail: "Large trail or path scribble made of the business's motif",
  kit: "Start-up kit doodle with the business's own motif",
};

/** Business-specific image files outside the scribble set. */
export const FILE_ART: Record<string, { what: string; where: string; shows: string }> = {
  "poster-draft": { what: "Draft poster preview", where: "Level 4 > Templates > Here's your draft poster (workbook preview)", shows: "Draft poster in the pop-art style for the business: a work scene, the Level 1 services, the kit's hooks and proofs" },
  "poster-a4": { what: "Blank poster PDF, A4", where: "Level 4 > Templates > Here's your draft poster > Open A4", shows: "Blank printable draft poster, A4" },
  "poster-letter": { what: "Blank poster PDF, Letter", where: "Level 4 > Templates > Here's your draft poster > Open Letter", shows: "Blank printable draft poster, Letter" },
  "tracker-example": { what: "Order tracker example", where: "Level 4 workbook page My order tracker (preview)", shows: "Filled example tracker with the business's corner doodles and example rows" },
  "tracker-a4": { what: "Blank order tracker PDF, A4", where: "Level 4 workbook page My order tracker > Open A4", shows: "Blank tracker with the business's corner doodles, A4" },
  "tracker-letter": { what: "Blank order tracker PDF, Letter", where: "Level 4 workbook page My order tracker > Open Letter", shows: "Blank tracker with the business's corner doodles, Letter" },
};


/** Markdown report for build-report and the validator file. */
export function kitReportMarkdown(kit: LaunchpadKit, result: KitValidation): string {
  const count = (level: KitFinding["level"]) => result.findings.filter((row) => row.level === level).length;
  const lines = [
    `# Kit validator report: ${kit.name} (${kit.ventureId})`,
    "",
    `Source: ${kit.source}`,
    `Result: ${result.ok ? "PASS" : "FAIL"}. ${count("error")} errors, ${count("warn")} warnings, ${count("info")} notes.`,
    `Learner-visible strings with another business's words: ${result.dogWords.length}.`,
    `Business-specific images still placeholders: ${result.placeholders.length}.`,
    "",
    "## Findings",
    "",
    "| Level | Check | Where | Detail |",
    "|---|---|---|---|",
    ...result.findings.map((row) => `| ${row.level} | ${row.check} | ${row.where.replace(/\|/g, "/")} | ${row.text.replace(/\|/g, "/").replace(/\n/g, " ")} |`),
    "",
    "## Image placeholders (for Storybird's count)",
    "",
    "| # | Art | Screen and slot | What it should show |",
    "|---|---|---|---|",
    ...result.placeholders.map((row, i) => `| ${i + 1} | ${row.what} | ${row.where} | ${row.shows} |`),
    "",
  ];
  return lines.join("\n");
}
