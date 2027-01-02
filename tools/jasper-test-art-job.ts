/**
 * Preview-only TEST job. Uploads Jasper draft icons and Maverick M3 openers to
 * the TEST academy-media bucket under new names, then stores new TEST lesson
 * versions for modules that already exist. Never talks to production Supabase.
 * Never overwrites a bucket object. Never prints keys.
 *
 * Runs only when VERCEL_ENV=preview, the branch is cursor/jasper-test-icons-4d3c,
 * and NEXT_PUBLIC_SUPABASE_URL is the TEST project.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { answerIconFileName } from "@/lib/academy/lessons/answer-icon-map";
import type { MasterPublishPayload } from "@/lib/academy/lessons/payload/master/publish-master";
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
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  const headers = splitCsv(lines[0] ?? "");
  return lines.slice(1).map((line) => {
    const cells = splitCsv(line);
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]));
  });
}

function splitCsv(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (ch === "," && !quoted) {
      cells.push(current);
      current = "";
    } else current += ch;
  }
  cells.push(current);
  return cells;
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

async function uploadNew(
  base: string,
  key: string,
  objectPath: string,
  filePath: string,
): Promise<"uploaded" | "skipped" | "failed"> {
  if (await publicExists(base, objectPath)) return "skipped";
  const response = await fetch(`${base}/storage/v1/object/${ACADEMY_MEDIA_BUCKET}/${objectPath}`, {
    method: "POST",
    headers: {
      ...supabaseKeyHeaders(key),
      "Content-Type": "image/png",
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
  return (await response.json()) as T;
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
    const images = [...new Set([...(payload.media?.images ?? []), ...iconFiles])].sort();
    const nextPayload: MasterPublishPayload = {
      ...payload,
      media: { ...payload.media, images },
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
      match: matchRows(payload, mapRows, moduleNumber),
    });
  }
  log("JASPER_M3", {
    versions: 0,
    reason: "Module 3 has no TEST lesson versions, and the app locks modules after Module 1.",
  });
}

main().catch((error) => {
  log("JASPER_JOB_FAILED", { reason: error instanceof Error ? error.message : "unknown" });
});
