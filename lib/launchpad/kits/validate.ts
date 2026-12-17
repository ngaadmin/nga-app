/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Kit validator. Fills the
 * shared template from a kit and reports what a reviewer needs to see:
 * missing or unknown slots, leftover dog words in learner text, unfilled
 * tokens, lookups tied to no service, art that is still a placeholder, and
 * stray cell text from the sheet.
 */
import { checkLaunchpadVenturePayload } from "@/lib/launchpad/content/check-payload";
import { PLACEHOLDER_LOGO_ICON_IDS } from "@/lib/launchpad/content/identity";
import { KIT_SLOTS, KIT_TOKENS } from "@/lib/launchpad/kits/manifest";
import type { KitReadResult } from "@/lib/launchpad/kits/read-kit-xlsx";
import { fillServiceTemplate, findScreen, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import type { LaunchpadVenturePayload } from "@/lib/launchpad/content/types";

export type KitFinding = { level: "error" | "warn" | "info"; check: string; where: string; text: string };

export type KitValidation = {
  ok: boolean;
  payload: LaunchpadVenturePayload;
  findings: KitFinding[];
  /** Learner-visible strings that still read as dog walking. */
  dogWords: { path: string; text: string }[];
  placeholders: { what: string; where: string; shows: string }[];
};

/** Words that belong to dog walking, not to every service business. */
export const DOG_WORD_RE = /\b(dogs?|puppy|puppies|pets?|owners?|walks?(?!-through)|walkers?|walking|walked|paws?|bones?|beagle|treats?|poop|leash(es)?|groom\w*|bark\w*|fetch)\b/i;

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

export function validateKit(template: ServiceTemplate, kit: LaunchpadKit, read?: KitReadResult): KitValidation {
  const findings: KitFinding[] = [];
  const add = (level: KitFinding["level"], check: string, where: string, text: string) => findings.push({ level, check, where, text });

  // Slots.
  const manifestIds = new Set(KIT_SLOTS.map((slot) => slot.id));
  for (const slot of KIT_SLOTS) if (!(slot.id in kit.slots)) add("error", "missing slot", slot.id, `Kit has no value for ${slot.id} (sheet row ${slot.sheetRows.join(", ")}).`);
  for (const id of Object.keys(kit.slots)) if (!manifestIds.has(id)) add("error", "unknown slot", id, `Kit has ${id}, which is not in the manifest.`);
  for (const slot of KIT_SLOTS) {
    const value = kit.slots[slot.id];
    if (Array.isArray(value) && value.length === 0 && slot.kind !== "pairs") add("error", "empty slot", slot.id, `${slot.id} is empty.`);
    if (slot.derivedFrom) add("info", "derived slot", slot.id, `Filled from ${slot.derivedFrom}.`);
  }

  // Fill.
  const { payload, problems } = fillServiceTemplate(template, kit);
  for (const problem of problems) add("error", problem.kind, problem.detail, problem.kind === "unfilled-token" ? `Token ${problem.detail} has no value.` : `Slot ${problem.detail} has no value.`);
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
  const runtime = placeholdersIn(template.payload);
  for (const row of strings) {
    for (const match of row.text.matchAll(/\[\[[A-Za-z_]+\]\]/g)) add("error", "unfilled token", row.path, `${match[0]} in "${row.text}"`);
    for (const match of row.text.matchAll(/\{[A-Za-z_-]+\}/g)) if (!runtime.has(match[0])) add("error", "unfilled token", row.path, `Unknown fill-in ${match[0]} in "${row.text}"`);
  }

  // Dog words (skip the expand list, where Dog walking is a real option for other kits).
  const dogWords = strings.filter((row) => DOG_WORD_RE.test(row.text) && !(kit.ventureId !== "dog-walking" && /grow\.ideas\[4\]\.options\[\d+\]\.(label|sentence)$/.test(row.path) && /^dog walking$/i.test(row.text)));
  if (kit.ventureId !== "dog-walking") for (const row of dogWords) add("error", "dog word", row.path, row.text);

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

  // Placeholder art.
  const placeholders: KitValidation["placeholders"] = [];
  const icons = (kit.slots["logo.icons"] ?? []) as { id: string; label: string }[];
  for (const icon of icons) {
    if ((PLACEHOLDER_LOGO_ICON_IDS as readonly string[]).includes(icon.id)) {
      placeholders.push({ what: `Logo icon "${icon.label}"`, where: "Level 1 > Build your identity > Design your logo (icon step, l1-s3-b2-t1-icon); also every logo shown in the workbook and on the tile badge", shows: `${icon.label} glyph, white on the logo color (placeholder: dashed ring with the letter ${icon.label.charAt(0)})` });
    } else if (!icons.length) add("error", "missing art", icon.id, "No icon.");
  }
  for (const [name, swap] of Object.entries(kit.art ?? {})) {
    if (swap === "art-tbc") placeholders.push(...ART_PLACES[name]?.map((place) => ({ what: `${name} art`, where: place.where, shows: place.shows })) ?? [{ what: `${name} art`, where: "unknown", shows: name }]);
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
export const ART_PLACES: Record<string, { where: string; shows: string }[]> = {
  paw: [
    { where: "Workbook: the small heading doodle on every workbook page (handbook-page Doodle)", shows: "Small outline motif for the business, next to page headings" },
    { where: "Workbook: margin doodles on long pages (scribble rhythm, 1 of 4 business doodles)", shows: "Business motif, small, in the page margin" },
    { where: "Workbook: Level 4 marketing sheet, flyer section pin", shows: "Business motif next to the flyer words" },
    { where: "Level 2 > Decide what to sell: offer summary, beside the extras line (AnchorDoodle)", shows: "Business motif, about 128px" },
    { where: "Level 5 > Get ready for the job (l5-s2-b1) and Record the job (l5-s3-b1): screen doodles", shows: "Business motif among the star and coins doodles" },
    { where: "Templates: business card template scribble", shows: "Business motif on the business card" },
  ],
  bone: [
    { where: "Workbook: margin doodles on long pages (scribble rhythm)", shows: "Second business motif (a yard tool or similar)" },
    { where: "Workbook: pinned doodles on the Level 2 pricing and Level 5 wrap pages", shows: "Second business motif" },
    { where: "Level 5 > Wrap up the job (l5-s2-b2): screen doodles", shows: "Second business motif with sparkle and heart" },
  ],
  treats: [
    { where: "Workbook: margin doodles (scribble rhythm) and the Level 5 ready page pin", shows: "Third business motif (a small cluster, for example leaves or grass clippings)" },
    { where: "Level 5 > Get ready for the job (l5-s2-b1): screen doodles", shows: "Third business motif with paw and star" },
  ],
  beagle: [
    { where: "Templates: Taking a customer order, page 1 scribble (surface.templates.pages[0].scribble)", shows: "Large scribble for the business, top of the page (Storybird's T10 says hedge)" },
    { where: "Workbook: weekly focus sheet large scribble", shows: "Large business scribble" },
  ],
  pawtrail: [
    { where: "Workbook: Level 2 product sheet and planning sheets (LargeScribble pawtrail)", shows: "Large trail or path scribble for the business" },
    { where: "Workbook: Level 4 marketing sheet large scribble", shows: "Large trail or path scribble for the business" },
  ],
};

/** Markdown report for build-report and the validator file. */
export function kitReportMarkdown(kit: LaunchpadKit, result: KitValidation): string {
  const count = (level: KitFinding["level"]) => result.findings.filter((row) => row.level === level).length;
  const lines = [
    `# Kit validator report: ${kit.name} (${kit.ventureId})`,
    "",
    `Source: ${kit.source}`,
    `Result: ${result.ok ? "PASS" : "FAIL"}. ${count("error")} errors, ${count("warn")} warnings, ${count("info")} notes.`,
    `Learner-visible strings with a dog word: ${kit.ventureId === "dog-walking" ? "(dog walking kit, not checked)" : result.dogWords.length}.`,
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
