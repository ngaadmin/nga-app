/**
 * Preview-only TEST job. Uploads Jasper draft icons, Maverick M3 r3 openers, and
 * the M3 library files to the TEST academy-media bucket under new names, patches
 * the two Maverick M2 emoji fixes, and stores Maverick M3 as a TEST draft.
 * Never talks to production Supabase. Never overwrites a bucket object.
 * Never prints keys.
 *
 * Runs only when VERCEL_ENV=preview, the branch is cursor/jasper-test-icons-4d3c,
 * and NEXT_PUBLIC_SUPABASE_URL is the TEST project.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { answerIconFileName } from "@/lib/academy/lessons/answer-icon-map";
import type { MasterPublishPayload } from "@/lib/academy/lessons/payload/master/publish-master";
import type { LessonPayload, PayloadScreenRow } from "@/lib/academy/lessons/payload/types";
import { ACADEMY_MEDIA_BUCKET } from "@/lib/academy/media/academy-media";
import { ACADEMY_MEDIA_CACHE_CONTROL, supabaseKeyHeaders } from "@/lib/academy/media/held-media";

const TEST_REF = "gullnudronyguhkwppta";
const PROD_REF = "ugsvzfbviukmpclvsdct";
const BRANCH = "cursor/jasper-test-icons-4d3c";
const ROOT = path.join(process.cwd(), "tools/jasper-drafts-2jan");

type MapRow = {
  cohort: string;
  module: string;
  lesson: string;
  screen: string;
  template: string;
  emoji: string;
  icon: string;
};

function log(event: string, detail: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ event, ...detail }));
}

function parseCsv(file: string): Record<string, string>[] {
  const text = readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  const rows = splitCsvRows(text);
  const headers = rows[0] ?? [];
  return rows.slice(1).filter((cells) => cells.some((cell) => cell.trim())).map((cells) =>
    Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""])),
  );
}

/** Split a CSV that may keep line breaks inside quoted cells. */
function splitCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        current += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (ch === "," && !quoted) {
      row.push(current);
      current = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(current);
      rows.push(row);
      row = [];
      current = "";
    } else current += ch;
  }
  if (current || row.length > 0) {
    row.push(current);
    rows.push(row);
  }
  return rows;
}

function headers(key: string): Record<string, string> {
  return { ...supabaseKeyHeaders(key), Accept: "application/json" };
}

async function publicExists(base: string, objectPath: string): Promise<boolean> {
  const response = await fetch(`${base}/storage/v1/object/public/${ACADEMY_MEDIA_BUCKET}/${objectPath}`, {
    method: "GET",
    cache: "no-store",
  });
  return response.ok;
}

function versionedLibraryName(file: string): string {
  return file.replace(/(\.[^.]+)$/, "-jasper-2jan$1");
}

function contentTypeFor(file: string): string {
  if (file.endsWith(".webp")) return "image/webp";
  if (file.endsWith(".jpg") || file.endsWith(".jpeg")) return "image/jpeg";
  return "image/png";
}

async function uploadNew(
  base: string,
  key: string,
  objectPath: string,
  filePath: string,
  contentType = "image/png",
): Promise<"uploaded" | "skipped" | "failed"> {
  if (await publicExists(base, objectPath)) return "skipped";
  const response = await fetch(`${base}/storage/v1/object/${ACADEMY_MEDIA_BUCKET}/${objectPath}`, {
    method: "POST",
    headers: {
      ...supabaseKeyHeaders(key),
      "Content-Type": contentType,
      "cache-control": ACADEMY_MEDIA_CACHE_CONTROL,
      "x-upsert": "false",
    },
    body: readFileSync(filePath),
  });
  if (response.ok) return "uploaded";
  if (response.status === 409) return "skipped";
  log("JASPER_UPLOAD_FAILED", { objectPath, status: response.status });
  return "failed";
}

async function rest<T>(base: string, key: string, query: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${base}/rest/v1/${query}`, {
    ...init,
    headers: {
      ...headers(key),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`${query.split("?")[0]} failed (${response.status})`);
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text.trim()) return undefined as T;
  return JSON.parse(text) as T;
}

function lessonText(lesson: MasterPublishPayload["explorer"][number], cohort: "explorer" | "pathfinder" | "maverick"): string {
  return lesson.screens
    .map((screen) => `${screen.settings[cohort]}\n${screen.text[cohort]}`)
    .join("\n");
}

function matchRows(payload: MasterPublishPayload, rows: MapRow[], moduleNumber: number) {
  const cohortKey = { Explorer: "explorer", Pathfinder: "pathfinder", Maverick: "maverick" } as const;
  let onScreen = 0;
  let elsewhere = 0;
  let missing = 0;
  for (const row of rows) {
    if (row.module !== `M${moduleNumber}`) continue;
    const cohort = cohortKey[row.cohort as keyof typeof cohortKey];
    if (!cohort) continue;
    const lesson = payload[cohort].find((item) => String(item.lessonNumber) === row.lesson);
    if (!lesson) {
      missing += 1;
      continue;
    }
    const screen = lesson.screens.find((item) => item.screenLabel === row.screen);
    const screenBlob = screen ? `${screen.settings[cohort]}\n${screen.text[cohort]}` : "";
    if (screenBlob.includes(row.emoji)) onScreen += 1;
    else if (lessonText(lesson, cohort).includes(row.emoji)) elsewhere += 1;
    else missing += 1;
  }
  return { onScreen, elsewhere, missing };
}

async function main(): Promise<void> {
  const vercelEnv = process.env.VERCEL_ENV ?? "";
  const branch = process.env.VERCEL_GIT_COMMIT_REF ?? "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (vercelEnv !== "preview" || branch !== BRANCH) {
    log("JASPER_JOB_SKIP", { vercelEnv, branch });
    return;
  }
  if (!supabaseUrl.includes(TEST_REF) || supabaseUrl.includes(PROD_REF)) {
    log("JASPER_JOB_REFUSED", { reason: "Supabase URL is not the TEST project." });
    return;
  }
  if (!serviceKey) {
    log("JASPER_JOB_FAILED", { reason: "TEST service key missing." });
    return;
  }

  const base = supabaseUrl.replace(/\/+$/, "");
  const iconDir = path.join(ROOT, "icons");
  const uploads: string[] = [];
  let failed = 0;
  for (const file of readdirSync(iconDir)) {
    const match = /^(.+)-40\.png$/.exec(file);
    if (!match?.[1]) continue;
    const objectPath = `images/${answerIconFileName(match[1])}`;
    const result = await uploadNew(base, serviceKey, objectPath, path.join(iconDir, file));
    uploads.push(`${result}:${objectPath}`);
    if (result === "failed") failed += 1;
    const source = path.join(iconDir, `${match[1]}-src.png`);
    try {
      readFileSync(source);
      const sourcePath = `images/answer-icon-${match[1]}-jasper-2jan.png`;
      const sourceResult = await uploadNew(base, serviceKey, sourcePath, source);
      uploads.push(`${sourceResult}:${sourcePath}`);
      if (sourceResult === "failed") failed += 1;
    } catch {
      // 40px render file is enough when a source copy was not committed.
    }
  }
  for (const file of readdirSync(path.join(ROOT, "openers"))) {
    if (!file.endsWith(".png")) continue;
    const versioned = file.replace(/\.png$/, "-jasper-2jan.png");
    const objectPath = `images/${versioned}`;
    const result = await uploadNew(base, serviceKey, objectPath, path.join(ROOT, "openers", file));
    uploads.push(`${result}:${objectPath}`);
    if (result === "failed") failed += 1;
  }
  for (const file of readdirSync(path.join(ROOT, "openers-r3"))) {
    if (!file.endsWith(".png")) continue;
    const versioned = file.replace(/\.png$/, "-jasper-2jan.png");
    const objectPath = `images/${versioned}`;
    const result = await uploadNew(base, serviceKey, objectPath, path.join(ROOT, "openers-r3", file));
    uploads.push(`${result}:${objectPath}`);
    if (result === "failed") failed += 1;
  }
  for (const file of readdirSync(path.join(ROOT, "openers-r4"))) {
    if (!file.endsWith(".png")) continue;
    const versioned = file.replace(/\.png$/, "-jasper-2jan.png");
    const objectPath = `images/${versioned}`;
    const result = await uploadNew(base, serviceKey, objectPath, path.join(ROOT, "openers-r4", file));
    uploads.push(`${result}:${objectPath}`);
    if (result === "failed") failed += 1;
  }
  for (const file of readdirSync(path.join(ROOT, "maverick-m3-library"))) {
    const versioned = versionedLibraryName(file);
    const objectPath = `images/${versioned}`;
    const result = await uploadNew(
      base,
      serviceKey,
      objectPath,
      path.join(ROOT, "maverick-m3-library", file),
      contentTypeFor(file),
    );
    uploads.push(`${result}:${objectPath}`);
    if (result === "failed") failed += 1;
  }
  log("JASPER_UPLOAD", {
    uploaded: uploads.filter((item) => item.startsWith("uploaded")).length,
    skipped: uploads.filter((item) => item.startsWith("skipped")).length,
    failed,
  });

  const mapRows = parseCsv(path.join(ROOT, "emoji-icon-map.csv")).map((row) => ({
    cohort: row.cohort ?? "",
    module: row.module ?? "",
    lesson: row.lesson ?? "",
    screen: row.screen ?? "",
    template: row.template ?? "",
    emoji: (row["original emoji or concept"] ?? "").replace(/\s*\(.*\)\s*$/, "").trim(),
    icon: row["icon id"] ?? "",
  }));

  const iconFiles = readdirSync(iconDir)
    .map((file) => /^(.+)-40\.png$/.exec(file)?.[1])
    .filter((id): id is string => Boolean(id))
    .map((id) => `images/${answerIconFileName(id)}`)
    .sort();

  for (const moduleNumber of [1, 2]) {
    const current = await rest<Array<{ version_id: string }>>(
      base,
      serviceKey,
      `academy_lesson_current?module_number=eq.${moduleNumber}&select=version_id`,
    );
    const previousId = current[0]?.version_id;
    if (!previousId) {
      log("JASPER_MODULE_MISSING", { moduleNumber });
      continue;
    }
    const versions = await rest<Array<{ id: string; payload: MasterPublishPayload }>>(
      base,
      serviceKey,
      `academy_lesson_versions?id=eq.${previousId}&select=id,payload`,
    );
    const payload = versions[0]?.payload;
    if (!payload) throw new Error(`Current payload missing for module ${moduleNumber}`);
    const patched = moduleNumber === 2 ? patchMaverickM2(payload) : { payload, changes: [] as string[] };
    if (moduleNumber === 2) {
      log("JASPER_M2_PATCH", {
        fromVersionId: previousId,
        changes: patched.changes,
        keptTapRevealFallback: true,
      });
    }
    const images = [...new Set([...(patched.payload.media?.images ?? []), ...iconFiles])].sort();
    const nextPayload: MasterPublishPayload = {
      ...patched.payload,
      media: { ...patched.payload.media, images },
    };
    const hash = `jasper-icons-2jan-${createHash("sha256").update(JSON.stringify(nextPayload)).digest("hex")}`;
    const existing = await rest<Array<{ id: string }>>(
      base,
      serviceKey,
      `academy_lesson_versions?module_number=eq.${moduleNumber}&content_hash=eq.${encodeURIComponent(hash)}&select=id`,
    );
    let versionId = existing[0]?.id;
    if (!versionId) {
      const inserted = await rest<Array<{ id: string }>>(base, serviceKey, "academy_lesson_versions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify({ module_number: moduleNumber, content_hash: hash, payload: nextPayload }),
      });
      versionId = inserted[0]?.id;
    }
    if (!versionId) throw new Error(`No version id for module ${moduleNumber}`);
    if (previousId !== versionId) {
      await rest(base, serviceKey, `academy_lesson_current?module_number=eq.${moduleNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ version_id: versionId }),
      });
    }
    log("JASPER_PUBLISH", {
      moduleNumber,
      previousVersionId: previousId,
      versionId,
      match: matchRows(nextPayload, mapRows, moduleNumber),
    });
  }
  await publishMaverickM3(base, serviceKey, iconFiles);
}

const M2_EMOJI_FIXES = [
  {
    lesson: 2,
    screen: "5",
    from: "B: 💬 'I sometimes make videos. Maybe we can talk later.'",
    to: "B: 🗣️ 'I sometimes make videos. Maybe we can talk later.'",
  },
  {
    lesson: 7,
    screen: "3",
    from: "NO: ⚽ Record the best moments of the soccer game",
    to: "NO: 🎬 Record the best moments of the soccer game",
  },
] as const;

function patchMaverickM2(payload: MasterPublishPayload): { payload: MasterPublishPayload; changes: string[] } {
  const changes: string[] = [];
  const maverick = payload.maverick.map((lesson) => ({
    ...lesson,
    screens: lesson.screens.map((screen) => {
      const fix = M2_EMOJI_FIXES.find(
        (item) => item.lesson === lesson.lessonNumber && item.screen === screen.screenLabel,
      );
      if (!fix) return screen;
      const settings = screen.settings.maverick ?? "";
      if (settings.includes(fix.to)) return screen;
      if (!settings.includes(fix.from)) {
        throw new Error(`Maverick M2 L${fix.lesson} S${fix.screen} no longer has the expected line.`);
      }
      changes.push(`L${fix.lesson} S${fix.screen}`);
      return {
        ...screen,
        settings: { ...screen.settings, maverick: settings.replace(fix.from, fix.to) },
      };
    }),
  }));
  return { payload: { ...payload, maverick }, changes };
}

function mirror(value: string): { explorer: string; pathfinder: string; maverick: string } {
  return { explorer: value, pathfinder: value, maverick: value };
}

function m3ImageFile(mapRow: Record<string, string>): string {
  const art = (mapRow.art ?? "").trim();
  const named = (mapRow["library file or proposed new asset"] ?? "").trim();
  if (art === "bespoke opener") {
    const lesson = mapRow.lesson;
    return `mv-m3-l${lesson}-opener-sketch-r3-jasper-2jan.png`;
  }
  if (art === "library" && named) return versionedLibraryName(named);
  return "";
}

function buildMaverickM3(mediaBase: string, iconFiles: string[]): MasterPublishPayload {
  const screens = parseCsv(path.join(ROOT, "scripts-2jan/Maverick-M3-Screens.csv"));
  const mapRows = parseCsv(path.join(ROOT, "openers-r3/maverick-m3-illustration-map.csv"));
  if (screens.length !== mapRows.length) {
    throw new Error(`M3 CSV has ${screens.length} rows and the r3 map has ${mapRows.length}.`);
  }
  const byLesson = new Map<number, PayloadScreenRow[]>();
  const images = new Set<string>(iconFiles);
  screens.forEach((row, index) => {
    const mapRow = mapRows[index] ?? {};
    const lessonNumber = Number(mapRow.lesson);
    if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 9) {
      throw new Error(`M3 map row ${index + 2} has no lesson.`);
    }
    const beat = row["Lesson Number"] === "Scenario Beat";
    const gameType = beat ? "scenario-beat" : (row["Game Type"] ?? "").trim();
    const screenLabel = beat ? `mv-m3-l${lessonNumber}-${(mapRow.screen ?? "").toLowerCase().replace(/\s+/g, "-")}` : (row.Screen ?? "").trim();
    const image = m3ImageFile(mapRow);
    if (image) images.add(`images/${image}`);
    const text = (row["Maverick Text"] ?? "").trim();
    const settings = beat
      ? [`ID: ${screenLabel}`, mapRow.description ? `IMAGE_BRIEF: ${mapRow.description}` : ""]
          .filter(Boolean)
          .join("\n")
      : (row["Maverick Settings"] ?? "").trim();
    const screen: PayloadScreenRow = {
      screenNumber: beat ? 0 : Number.parseInt(screenLabel, 10) || 0,
      screenLabel,
      gameType,
      text: mirror(text),
      image: mirror(image),
      settings: mirror(settings),
      error: mirror((row["Error Maverick"] ?? "").trim()),
    };
    const list = byLesson.get(lessonNumber) ?? [];
    list.push(screen);
    byLesson.set(lessonNumber, list);
  });

  const skills = [
    { skillId: "budgeting-basics", skillName: "Run a Simple Money System" },
    { skillId: "compound-saving", skillName: "Protect a Safety Buffer" },
    { skillId: "building-buffers", skillName: "Review Your Numbers" },
  ] as const;
  const lessons: LessonPayload[] = [];
  for (let lessonNumber = 1; lessonNumber <= 9; lessonNumber += 1) {
    const skill = skills[(lessonNumber - 1) % 3]!;
    const lessonScreens = byLesson.get(lessonNumber) ?? [];
    if (lessonScreens.length === 0) throw new Error(`M3 lesson ${lessonNumber} has no screens.`);
    lessons.push({
      moduleNumber: 3,
      lessonNumber,
      lessonTitle: skill.skillName,
      moduleName: "Be the boss of your money",
      level: 3,
      characters: { explorer: "Senna", pathfinder: "Senna", maverick: "Senna", support: "" },
      skillId: skill.skillId,
      skillName: skill.skillName,
      screens: lessonScreens,
    });
  }
  return {
    schemaVersion: 1,
    moduleNumber: 3,
    mediaBase,
    media: { images: [...images].sort(), audio: [] },
    explorer: lessons,
    pathfinder: lessons,
    maverick: lessons,
  };
}

function replaceOpenerName(value: string): string {
  return value.replace(/mv-m3-l([1-9])-opener-sketch-r3-jasper-2jan\.png/g, "mv-m3-l$1-opener-sketch-r4-jasper-2jan.png");
}

async function pointM3OpenersAtR4(
  base: string,
  serviceKey: string,
  versionId: string,
): Promise<MasterPublishPayload> {
  const versions = await rest<Array<{ payload: MasterPublishPayload }>>(
    base,
    serviceKey,
    `academy_lesson_versions?id=eq.${versionId}&select=payload`,
  );
  const payload = versions[0]?.payload;
  if (!payload) throw new Error("Current Module 3 payload is missing.");
  const next = structuredClone(payload);
  for (const cohort of ["explorer", "pathfinder", "maverick"] as const) {
    for (const lesson of next[cohort]) {
      for (const screen of lesson.screens) {
        screen.image = {
          explorer: replaceOpenerName(screen.image.explorer ?? ""),
          pathfinder: replaceOpenerName(screen.image.pathfinder ?? ""),
          maverick: replaceOpenerName(screen.image.maverick ?? ""),
        };
      }
    }
  }
  next.media = {
    ...next.media,
    images: next.media.images.map((image) => replaceOpenerName(image)),
  };
  return next;
}

async function publishMaverickM3(base: string, serviceKey: string, iconFiles: string[]): Promise<void> {
  const current = await rest<Array<{ version_id: string }>>(
    base,
    serviceKey,
    "academy_lesson_current?module_number=eq.3&select=version_id",
  );
  const previousId = current[0]?.version_id ?? null;
  const payload = previousId
    ? await pointM3OpenersAtR4(base, serviceKey, previousId)
    : buildMaverickM3(`${base}/storage/v1/object/public/${ACADEMY_MEDIA_BUCKET}`, iconFiles);
  const hash = `jasper-m3-r4-${createHash("sha256").update(JSON.stringify(payload)).digest("hex")}`;
  const existing = await rest<Array<{ id: string }>>(
    base,
    serviceKey,
    `academy_lesson_versions?module_number=eq.3&content_hash=eq.${encodeURIComponent(hash)}&select=id`,
  );
  let versionId = existing[0]?.id;
  if (!versionId) {
    const inserted = await rest<Array<{ id: string }>>(base, serviceKey, "academy_lesson_versions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ module_number: 3, content_hash: hash, payload }),
    });
    versionId = inserted[0]?.id;
  }
  if (!versionId) throw new Error("No version id for module 3");
  if (!previousId) {
    await rest(base, serviceKey, "academy_lesson_current", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ module_number: 3, version_id: versionId }),
    });
  } else if (previousId !== versionId) {
    await rest(base, serviceKey, "academy_lesson_current?module_number=eq.3", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ version_id: versionId }),
    });
  }
  const attached = payload.maverick.flatMap((lesson) => lesson.screens).filter((screen) => screen.image.maverick).length;
  log("JASPER_M3", {
    previousVersionId: previousId,
    versionId,
    lessons: payload.maverick.length,
    screens: payload.maverick.reduce((sum, lesson) => sum + lesson.screens.length, 0),
    screensWithArt: attached,
    audio: 0,
    reachable: false,
    reason: "Module 3 is stored in TEST. The app still stops at Module 1, and no module reader was added.",
  });
}

main().catch((error) => {
  log("JASPER_JOB_FAILED", { reason: error instanceof Error ? error.message : "unknown" });
});
