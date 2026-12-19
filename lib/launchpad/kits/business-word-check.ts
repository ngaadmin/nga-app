/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Business-word check.
 *
 * Shared code (lib/launchpad, components/launchpad, app pages under launchpad),
 * the shared service template and shared art files must not carry words that
 * belong to one business. The word list is built from every kit's own word set
 * (its tokens, content/launchpad/kits/*.kit.json) plus that kit's short curated
 * list (content/launchpad/kits/words/<ventureId>.json), so a new kit adds its
 * words just by existing.
 *
 * What is scanned in code: string literals, template-literal text and JSX text.
 * Comments and identifiers are not scanned (they never reach a learner).
 * What is not shared: a kit's own folders (see KIT_OWNED), tests and fixtures.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

export type KitWordSet = { ventureId: string; words: string[]; /** Phrases that contain a word but are shared (for example walk-through). */ allow?: string[] };

/** Text with every kit's allowed phrases taken out. */
export function withoutAllowed(text: string, kits: readonly KitWordSet[]): string {
  let out = text;
  for (const kit of kits) for (const phrase of kit.allow ?? []) out = out.replace(new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), " ");
  return out;
}
export type BusinessWordHit = { file: string; line: number; word: string; ventureId: string; text: string };

/** Words that show up in kit tokens but are not business-specific. */
const GENERIC = new Set(["business", "businesses", "service", "services", "customer", "customers", "ready", "your", "my", "the", "and", "for", "job", "jobs", "checked", "people", "client", "clients", "work", "help", "care",
  // Art role names: every kit's art map uses them (mascot, motif, trail, ...), so they are shared.
  "mascot", "motif", "trail", "pack", "long", "kit", "maintenance",
  // Generic commerce words shared across service and product kits.
  "order", "orders", "piece", "pieces", "range", "seller", "sellers", "handmade", "product"]);

/** Paths a kit owns. Anything under them is that kit's own content. */
export const KIT_OWNED = [
  /^lib\/launchpad\/kits\/own\/[^/]+\//,
  /^lib\/launchpad\/content\/source\/[^/]+\//,
  /^content\/launchpad\/kits\/(words|rules|reports|source)\//,
  /^content\/launchpad\/kits\/[^/]+\.kit\.json$/,
  /^content\/launchpad\/[^/]+\.load\.json$/,
  /^public\/launchpad\/kits\/[^/]+\//,
  /^public\/launchpad\/placeholders\//,
  // Legacy dog-walking asset paths kept so untouched live prod payload 426d3829 never 404s.
  /^public\/launchpad\/scribbles\/(beagle|bone|paw|treats)\.png$/,
  /^public\/launchpad\/workbook\/(beagle|paw-ticket)\.png$/,
];

/**
 * The exception list. Keep it short; every entry needs a reason.
 * file: repo path; text: the exact literal (or a substring of it); word: the flagged word.
 */
export const BUSINESS_WORD_EXCEPTIONS: { file: string; text: string; word: string; reason: string }[] = [
  {
    file: "lib/launchpad/content/delivery/copy.ts",
    text: "walking",
    word: "walk",
    reason: "p20 travel choice ('How will you get there?': walking, bike, scooter, a lift). Every service kit's learner can walk to a job; it is not the dog-walking service.",
  },
  {
    file: "lib/launchpad/content/delivery/copy.ts",
    text: "walking",
    word: "walking",
    reason: "Same p20 travel choice as above.",
  },
  {
    file: "content/launchpad/kits/service-template.json",
    text: "walking",
    word: "walk",
    reason: "The p20 travel choice in the shared template (lifted from delivery/copy.ts).",
  },
  {
    file: "content/launchpad/kits/service-template.json",
    text: "walking",
    word: "walking",
    reason: "Same p20 travel choice as above.",
  },
];

/**
 * Registry files: shared places that exist to list every business, so they must say the names.
 * Each needs a reason. Business copy, logic or art still never lives here.
 */
export const REGISTRY_FILES: { path: RegExp; reason: string }[] = [
  { path: /^lib\/launchpad\/kits\/registry\.ts$/, reason: "The kit registry: venture ids, logo icon ids and legacy-payload mapping." },
  { path: /^lib\/launchpad\/venture-blueprints\.ts$/, reason: "The shopfront catalogue: one card (id, name, tagline) per business, built and planned." },
  { path: /^lib\/launchpad\/venture-test\/launchpad-home-data\.ts$/, reason: "The Launchpad home tiles: one tile per business id." },
  { path: /^components\/launchpad\/venture\/identity\/logo-icons\.tsx$/, reason: "The shared logo icon library: each icon is named for what it draws (paw, grass); kits pick ids from it." },
  { path: /^components\/launchpad\/venture-test\/launchpad-home-art\.tsx$/, reason: "The shopfront icon library: one icon key per business card." },
  { path: /^public\/launchpad\/shopfront\//, reason: "Shopfront tile pictures, one per business, named by venture id." },
];

/**
 * Shared modules allowed to import a kit's own folder (lib/launchpad/kits/own/<id>/) at runtime.
 * They build the reference kit's payload or name it. Everything else reads the active payload,
 * so a missing value fails the validator instead of falling back to dog text. Type-only imports are fine.
 */
export const REFERENCE_BUILDERS: { file: string; reason: string }[] = [
  { file: "lib/launchpad/kits/registry.ts", reason: "Names the reference kit and its legacy art and surface." },
  { file: "lib/launchpad/content/seed/launchpad-test-venture-seed.ts", reason: "Builds the reference payload." },
  { file: "lib/launchpad/content/seed/identity-silver.ts", reason: "Builds the reference payload's identity screens." },
  { file: "lib/launchpad/content/planning/screens.ts", reason: "Builds the reference payload's planning screens." },
  { file: "lib/launchpad/content/pricing/screens.ts", reason: "Builds the reference payload's pricing screens." },
  { file: "lib/launchpad/content/level-up/screens.ts", reason: "Builds the reference payload's Level Up screens." },
  { file: "lib/launchpad/content/getting-ready/screens.ts", reason: "Builds the reference payload's Getting Ready screens." },
  { file: "lib/launchpad/content/delivery/copy.ts", reason: "Screen-builder copy; only delivery/screens.ts (a builder) imports it." },
  { file: "lib/launchpad/content/sales/screens.ts", reason: "Builds the reference payload's sales screens." },
  { file: "lib/launchpad/load/paths.ts", reason: "The load pipeline reads the reference kit's source sheets." },
  { file: "lib/launchpad/venture-test/handbook.ts", reason: "Test shortcut only: fills the reference kit's sample answers when that kit is open; other kits get neutral samples." },
];

export type ReferenceImportHit = { file: string; line: number; text: string; why: string };

/** Shared code that imports a kit's own folder without being a listed builder, or re-exports it. */
export function scanReferenceImports(root: string): ReferenceImportHit[] {
  const files: string[] = [];
  for (const r of SCAN_ROOTS) walk(root, r, files);
  const hits: ReferenceImportHit[] = [];
  for (const f of files) {
    if (!/\.(ts|tsx)$/.test(f) || SKIP.some((re) => re.test(f)) || KIT_OWNED.some((re) => re.test(f))) continue;
    const source = readFileSync(path.join(root, f), "utf8");
    if (!source.includes("/kits/own/")) continue;
    const sf = ts.createSourceFile(f, source, ts.ScriptTarget.Latest, true, f.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const builder = REFERENCE_BUILDERS.some((b) => b.file === f);
    sf.statements.forEach((st) => {
      const spec = (ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) && st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier) ? st.moduleSpecifier.text : "";
      if (!spec.includes("/kits/own/")) return;
      const line = sf.getLineAndCharacterOfPosition(st.getStart(sf)).line + 1;
      const text = st.getText(sf).slice(0, 140);
      if (ts.isImportDeclaration(st) && st.importClause?.isTypeOnly) return;
      if (ts.isExportDeclaration(st) && !builder) hits.push({ file: f, line, text, why: "re-exports a kit's own content into shared code" });
      else if (ts.isImportDeclaration(st) && !builder) hits.push({ file: f, line, text, why: "imports a kit's own content outside the reference builders (a dog fallback)" });
    });
  }
  return hits;
}

const SCAN_ROOTS = ["lib/launchpad", "components/launchpad", "app"];
const SKIP = [/\.test\.tsx?$/, /\/__fixtures__\//, /\/fixtures\//, /^lib\/launchpad\/kits\/business-word-check\.ts$/];

function walk(root: string, dir: string, out: string[]) {
  const abs = path.join(root, dir);
  if (!existsSync(abs)) return;
  for (const name of readdirSync(abs)) {
    const rel = path.posix.join(dir, name);
    const st = statSync(path.join(root, rel));
    if (st.isDirectory()) walk(root, rel, out);
    else out.push(rel);
  }
}

export function kitWordSets(root: string): KitWordSet[] {
  const dir = path.join(root, "content/launchpad/kits");
  const kits = readdirSync(dir).filter((f) => f.endsWith(".kit.json"));
  const raw = kits.map((f) => {
    const kit = JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { ventureId: string; tokens: Record<string, string> };
    const fromTokens = Object.values(kit.tokens ?? {})
      .join(" ")
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 3 && !GENERIC.has(w));
    const curatedFile = path.join(dir, "words", kit.ventureId + ".json");
    const own = existsSync(curatedFile) ? (JSON.parse(readFileSync(curatedFile, "utf8")) as { words: string[]; allow?: string[] }) : { words: [] };
    return { ventureId: kit.ventureId, words: [...new Set([...fromTokens, ...own.words.map((w) => w.toLowerCase())])], allow: own.allow ?? [] };
  });
  // A word that two kits share is not business-specific.
  const count = new Map<string, number>();
  for (const k of raw) for (const w of k.words) count.set(w, (count.get(w) ?? 0) + 1);
  return raw.map((k) => ({ ...k, words: k.words.filter((w) => (count.get(w) ?? 0) < 2).sort() }));
}

/** "walk" also catches walks, walked, walking, walker, walkers; "groom*" is a prefix. */
export function wordPattern(word: string): RegExp {
  if (word.endsWith("*")) return new RegExp("\\b" + word.slice(0, -1) + "[a-z]*\\b", "i");
  const stem = word.replace(/(s|es)$/, "");
  return new RegExp("\\b(" + word + "|" + stem + "(s|es|ed|ing|er|ers)?)\\b", "i");
}

function literalsOf(file: string, source: string): { line: number; text: string }[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: { line: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) return;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) {
      const text = ts.isJsxText(node) ? node.getText(sf) : node.text;
      if (text.trim()) out.push({ line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, text });
    }
    if (ts.isTemplateExpression(node)) {
      const h = node.head;
      if (h.text.trim()) out.push({ line: sf.getLineAndCharacterOfPosition(h.getStart(sf)).line + 1, text: h.text });
      node.templateSpans.forEach((s) => {
        visit(s.expression);
        if (s.literal.text.trim()) out.push({ line: sf.getLineAndCharacterOfPosition(s.literal.getStart(sf)).line + 1, text: s.literal.text });
      });
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

/** Text in the shared template, minus [[tokens]] and {"$slot"} holes (they are filled per kit). */
function templateStrings(value: unknown, out: string[]) {
  if (typeof value === "string") out.push(value.replace(/\[\[[^\]]+\]\]/g, " "));
  else if (Array.isArray(value)) value.forEach((v) => templateStrings(v, out));
  else if (value && typeof value === "object") {
    if ("$slot" in (value as object)) return;
    Object.values(value as object).forEach((v) => templateStrings(v, out));
  }
}

function isException(file: string, text: string, word: string) {
  if (REGISTRY_FILES.some((r) => r.path.test(file))) return true;
  return BUSINESS_WORD_EXCEPTIONS.some((e) => e.file === file && e.word === word && text.includes(e.text));
}

export function scanBusinessWords(root: string): { hits: BusinessWordHit[]; filesScanned: number; kits: KitWordSet[] } {
  const kits = kitWordSets(root);
  const patterns = kits.flatMap((k) => k.words.map((w) => ({ ventureId: k.ventureId, word: w, re: wordPattern(w) })));
  const files: string[] = [];
  for (const r of SCAN_ROOTS) walk(root, r, files);
  const shared = files.filter(
    (f) =>
      /\.(ts|tsx)$/.test(f) &&
      (f.startsWith("app/") ? f.includes("launchpad") : true) &&
      !SKIP.some((re) => re.test(f)) &&
      !KIT_OWNED.some((re) => re.test(f)),
  );
  const hits: BusinessWordHit[] = [];
  const check = (file: string, line: number, raw: string) => {
    const text = withoutAllowed(raw, kits);
    for (const p of patterns) {
      if (p.re.test(text) && !isException(file, raw, p.word)) hits.push({ file, line, word: p.word, ventureId: p.ventureId, text: raw.trim().slice(0, 140) });
    }
  };
  for (const f of shared) for (const l of literalsOf(f, readFileSync(path.join(root, f), "utf8"))) check(f, l.line, l.text);
  // The shared template.
  const tpl = path.join(root, "content/launchpad/kits/service-template.json");
  if (existsSync(tpl)) {
    const strings: string[] = [];
    templateStrings(JSON.parse(readFileSync(tpl, "utf8")), strings);
    strings.forEach((s) => check("content/launchpad/kits/service-template.json", 0, s));
  }
  // Shared art: file names under public/launchpad outside a kit's own folder.
  const art: string[] = [];
  walk(root, "public/launchpad", art);
  for (const f of art) if (!KIT_OWNED.some((re) => re.test(f))) check(f, 0, path.posix.basename(f).replace(/\.[a-z0-9]+$/i, "").replace(/[-_]/g, " "));
  return { hits, filesScanned: shared.length + art.length + 1, kits };
}
