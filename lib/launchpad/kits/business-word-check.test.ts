import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BUSINESS_WORD_EXCEPTIONS,
  REFERENCE_BUILDERS,
  REGISTRY_FILES,
  kitWordSets,
  scanBusinessWords,
  scanReferenceImports,
  wordPattern,
} from "@/lib/launchpad/kits/business-word-check";
import { BUNDLED_KITS, SERVICE_TEMPLATE } from "@/lib/launchpad/kits/kit-seed";
import { validateKit } from "@/lib/launchpad/kits/validate";
import type { LaunchpadKit } from "@/lib/launchpad/kits/template";

const root = process.cwd();

describe("business-word build check (TEST COPY)", () => {
  it("finds no kit's business words in shared code, the shared template or shared art", () => {
    const result = scanBusinessWords(root);
    expect(result.filesScanned).toBeGreaterThan(100);
    expect(result.kits.map((k) => k.ventureId).sort()).toEqual(["dog-walking", "handmade-jewelry", "lawn-mowing"]);
    expect(result.hits.map((h) => `${h.file}:${h.line} [${h.ventureId}: ${h.word}] ${h.text}`)).toEqual([]);
  });

  it("finds no shared runtime module reading a kit's own content (no dog fallbacks)", () => {
    expect(scanReferenceImports(root).map((h) => `${h.file}:${h.line} ${h.why}`)).toEqual([]);
  });

  it("keeps every exception short and explained", () => {
    for (const e of [...BUSINESS_WORD_EXCEPTIONS, ...REGISTRY_FILES, ...REFERENCE_BUILDERS]) expect(e.reason.length).toBeGreaterThan(20);
    expect(BUSINESS_WORD_EXCEPTIONS.length).toBeLessThanOrEqual(10);
  });

  it("catches word forms and flags a planted fallback", () => {
    expect(wordPattern("walk").test("Walks done")).toBe(true);
    expect(wordPattern("groom*").test("grooming")).toBe(true);
    expect(wordPattern("dog").test("doghouse")).toBe(false);
    const tmp = mkdtempSync(path.join(tmpdir(), "bw-"));
    mkdirSync(path.join(tmp, "content/launchpad/kits/words"), { recursive: true });
    mkdirSync(path.join(tmp, "lib/launchpad/content"), { recursive: true });
    for (const f of ["dog-walking.kit.json", "lawn-mowing.kit.json", "words/dog-walking.json", "words/lawn-mowing.json"])
      writeFileSync(path.join(tmp, "content/launchpad/kits", f), readFileSync(path.join(root, "content/launchpad/kits", f)));
    writeFileSync(path.join(tmp, "lib/launchpad/content/x.ts"), 'export const label = (v?: string) => v ?? "Walk one dog at a time";\nimport { HOOKS } from "@/lib/launchpad/kits/own/dog-walking/sales";\n');
    const words = scanBusinessWords(tmp).hits.map((h) => h.word);
    expect(words).toContain("dog");
    expect(scanReferenceImports(tmp)).toHaveLength(1);
  });
});

describe("kit validator art checks (TEST COPY)", () => {
  const lawn = BUNDLED_KITS["lawn-mowing"] as LaunchpadKit;
  it("passes the Yard kit as built", () => {
    expect(validateKit(SERVICE_TEMPLATE, lawn, undefined, kitWordSets(root)).ok).toBe(true);
  });
  it("fails when a shared-slot asset points at another business's file", () => {
    const art = { ...(lawn as { art?: Record<string, string> }).art, mascot: "/launchpad/kits/dog-walking/scribbles/beagle.png" };
    const result = validateKit(SERVICE_TEMPLATE, { ...lawn, art } as LaunchpadKit, undefined, kitWordSets(root));
    expect(result.ok).toBe(false);
    expect(result.findings.some((f) => f.check === "other business art")).toBe(true);
  });
  it("fails when a poster PDF points at another business's file", () => {
    const art = { ...(lawn as { art?: Record<string, string> }).art, "poster-a4": "/launchpad/kits/dog-walking/posters/blank-poster-A4.pdf" };
    expect(validateKit(SERVICE_TEMPLATE, { ...lawn, art } as LaunchpadKit, undefined, kitWordSets(root)).ok).toBe(false);
  });
  it("fails when a required payload value is missing instead of falling back", () => {
    const slots = { ...lawn.slots };
    delete (slots as Record<string, unknown>)["l1-offer"];
    expect(validateKit(SERVICE_TEMPLATE, { ...lawn, slots } as LaunchpadKit, undefined, kitWordSets(root)).ok).toBe(false);
  });
});
