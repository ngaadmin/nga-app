/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Builds the shared service
 * template and the kit files, then validates them. Local files only; it never
 * talks to a database.
 *
 *   npx tsx --tsconfig tsconfig.json tools/launchpad-kit-build.ts [base-dog-payload.json]
 *
 * 1. Dog walking payload from code (with the test-copy knock-ons).
 * 2. content/launchpad/kits/service-template.json: slots lifted out, business words tokenized.
 * 3. content/launchpad/kits/dog-walking.kit.json: dog walking's slot values and tokens.
 *    Filling the template with it must give the dog walking payload back exactly.
 * 4. content/launchpad/kits/lawn-mowing.kit.json from the Yard Maintenance sheet.
 * 5. Validator reports in content/launchpad/kits/reports/.
 * 6. supabase/seeds/launchpad_kit_drafts_test.sql: draft rows for the TEST
 *    project only (no current pointer moves).
 * Optional argument: the 5faef6fa dog walking payload, to list what the
 * knock-ons changed (content/launchpad/kits/reports/dog-walking-regeneration.md).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { canonicalJson, launchpadContentHash } from "@/lib/launchpad/content/content-hash";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import { readKitXlsx, type KitReaderChoices } from "@/lib/launchpad/kits/read-kit-xlsx";
import { buildServiceTemplate, extractKitSlots, fillServiceTemplate, type LaunchpadKit } from "@/lib/launchpad/kits/template";
import { kitWordSets } from "@/lib/launchpad/kits/business-word-check";
import { kitReportMarkdown, validateKit } from "@/lib/launchpad/kits/validate";
import { YARD_MAINTENANCE_ART } from "@/lib/launchpad/kits/own/lawn-mowing/art";
import { keepYardMaintenanceIds, YARD_MAINTENANCE_COPY_OVERRIDES } from "@/lib/launchpad/kits/own/lawn-mowing/yard-maintenance-copy";

const root = process.cwd();

/** The kit's own rules file (content/launchpad/kits/rules/<ventureId>.json). */
function kitRules(ventureId: string): { ideaBlocks: { addonId: string; ideaId: string }[]; reader?: KitReaderChoices } {
  const file = path.join(root, "content/launchpad/kits/rules", ventureId + ".json");
  if (!existsSync(file)) return { ideaBlocks: [] };
  return JSON.parse(readFileSync(file, "utf8"));
}
const out = (rel: string, text: string) => {
  writeFileSync(path.join(root, rel), text);
  console.log(`Wrote ${rel}`);
};

export const DOG_WALKING_TOKENS: Record<string, string> = {
  business_type: "dog walking",
  venture_noun: "dog walking service",
  product_phrase: "my dog walking business",
  customer_noun: "owner",
  care_for_noun: "dog",
  care_for_plural: "dogs",
  job_noun: "dog walking",
  job_noun_plural: "dog walking",
  competitor_noun: "dog walkers",
  competitor_short: "walkers",
  competitor_heading: "Walkers checked",
  pet_noun: "pet",
  finish_business_line: "Your dog walking business is ready.",
  workbook_scribble: "mascot",
};

const dog = launchpadTestVentureSeed("dog-walking");
const template = buildServiceTemplate(dog);
out("content/launchpad/kits/service-template.json", `${JSON.stringify(template, null, 1)}\n`);

const dogKit: LaunchpadKit = {
  kitVersion: 1,
  kind: "service",
  ventureId: "dog-walking",
  name: "Dog walking",
  source: "Code-built dog walking payload (cursor/launchpad-payload-test-yard), with the 17 Dec 2026 test-copy knock-ons",
  tokens: DOG_WALKING_TOKENS,
  slots: extractKitSlots(dog),
  art: { ...(dog.art ?? {}) },
};
out("content/launchpad/kits/dog-walking.kit.json", `${JSON.stringify(dogKit, null, 1)}\n`);
const again = fillServiceTemplate(template, dogKit);
if (again.problems.length || canonicalJson(again.payload) !== canonicalJson(dog)) {
  console.error("Dog walking does not regenerate from the template.", again.problems);
  process.exit(1);
}
console.log("Dog walking regenerates from the template exactly.");

const sheet = "content/launchpad/kits/source/yard-maintenance-working-17-dec.xlsx";
const read = readKitXlsx(new Uint8Array(readFileSync(path.join(root, sheet))), {
  ventureId: "lawn-mowing",
  name: "Yard Maintenance",
  source: `${sheet} (copy of Yard Maintenance WORKING (17 Dec).xlsx, column J)`,
  dogTemplateSlots: dogKit.slots,
  ideaBlocks: kitRules("lawn-mowing").ideaBlocks,
  reader: kitRules("lawn-mowing").reader,
});
// MLD-83: relabelled options keep their earlier saved-answer ids.
read.kit.slots = keepYardMaintenanceIds(read.kit.slots);
read.kit.copyOverrides = YARD_MAINTENANCE_COPY_OVERRIDES;
read.kit.art = { ...YARD_MAINTENANCE_ART };
out("content/launchpad/kits/lawn-mowing.kit.json", `${JSON.stringify(read.kit, null, 1)}\n`);

const words = kitWordSets(root);
const dogResult = validateKit(template, dogKit, undefined, words);
const lawnResult = validateKit(template, read.kit, read, words);
const jewelryKit = JSON.parse(readFileSync(path.join(root, "content/launchpad/kits/handmade-jewelry.kit.json"), "utf8")) as LaunchpadKit;
const jewelryResult = validateKit(template, jewelryKit, undefined, words);
out("content/launchpad/kits/reports/handmade-jewelry.validator.md", kitReportMarkdown(jewelryKit, jewelryResult));
out("content/launchpad/kits/reports/handmade-jewelry.payload.json", JSON.stringify(jewelryResult.payload, null, 1) + "\n");
out("content/launchpad/kits/reports/dog-walking.validator.md", kitReportMarkdown(dogKit, dogResult));
out("content/launchpad/kits/reports/lawn-mowing.validator.md", kitReportMarkdown(read.kit, lawnResult));
out("content/launchpad/kits/reports/lawn-mowing.payload.json", `${JSON.stringify(lawnResult.payload, null, 1)}\n`);

// Draft rows for the TEST project. Insert only; no pointer moves.
const sqlRow = (payload: unknown, ventureId: string) => {
  const json = canonicalJson(payload).replace(/'/g, "''");
  return `insert into public.launchpad_venture_versions (venture_id, content_hash, payload)\nvalues ('${ventureId}', '${launchpadContentHash(payload)}', '${json}'::jsonb)\non conflict do nothing;\n`;
};
out(
  "supabase/seeds/launchpad_kit_drafts_test.sql",
  [
    "-- TEST COPY ONLY (cursor/launchpad-payload-test-yard). Run on the TEST project gullnudronyguhkwppta.",
    "-- Never on production. Inserts draft versions; launchpad_venture_current is not touched.",
    "-- View with /test-launchpad-venture?venture=<id>&draft=latest on the preview.",
    sqlRow(lawnResult.payload, "lawn-mowing"),
    sqlRow(jewelryResult.payload, "handmade-jewelry"),
    sqlRow(dog, "dog-walking"),
  ].join("\n"),
);

// What the knock-ons changed against the live beta dog walking payload.
const basePath = process.argv[2];
if (basePath && existsSync(basePath)) {
  const base = JSON.parse(readFileSync(basePath, "utf8"));
  const diffs: string[] = [];
  const walk = (a: unknown, b: unknown, at: string) => {
    if (JSON.stringify(a) === JSON.stringify(b)) return;
    if (a && b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b)) {
      if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) {
        diffs.push(`- \`${at}\`: ${a.length} items -> ${b.length} items. Added: ${b.filter((x) => !a.some((y) => JSON.stringify(y) === JSON.stringify(x))).map((x) => JSON.stringify(x).slice(0, 140)).join("; ") || "none"}`);
        return;
      }
      const keys = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
      for (const key of keys) walk((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], at ? `${at}.${key}` : key);
      return;
    }
    diffs.push(`- \`${at}\`: ${JSON.stringify(a)?.slice(0, 160)} -> ${JSON.stringify(b)?.slice(0, 160)}`);
  };
  walk(base, dog, "");
  out(
    "content/launchpad/kits/reports/dog-walking-regeneration.md",
    [
      "# Dog walking regeneration",
      "",
      "Template + dog-walking.kit.json gives the code-built dog walking payload exactly (checked by this tool and kits.test.ts).",
      `Compared with the live beta payload (5faef6fa), ${diffs.length} paths differ. Each is a 17 Dec 2026 test-copy knock-on:`,
      "",
      ...diffs,
      "",
    ].join("\n"),
  );
}
console.log(`Handmade jewelry kit: ${jewelryResult.ok ? "PASS" : "FAIL"}, ${jewelryResult.findings.filter((f) => f.level === "error").length} errors, ${jewelryResult.dogWords.length} other-business strings, ${jewelryResult.placeholders.length} image placeholders.`);
console.log(`Lawn mowing kit: ${lawnResult.ok ? "PASS" : "FAIL"}, ${lawnResult.findings.filter((f) => f.level === "error").length} errors, ${lawnResult.dogWords.length} dog-word strings, ${lawnResult.placeholders.length} image placeholders.`);
