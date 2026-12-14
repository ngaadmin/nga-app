import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

import { ACADEMY_MODULE_TITLES } from "@/lib/dashboard/academy-content";
import type { AcademyLevelId } from "@/lib/dashboard/academy-state";
import type { MasteryCohort } from "@/lib/dashboard/mastery-cohort";
import { STORY_CREDIT } from "@/lib/academy/lessons/story-audio/audio-base";
import { rehomeBetweenLessonBeats } from "@/lib/academy/lessons/payload/explorer-m1/convert-explorer-workbook";
import {
  readWorkbookSheets,
  type WorkbookSheet,
} from "@/lib/academy/lessons/payload/parse-authoring-table";
import type { LessonPayload, PayloadCohortCopy, PayloadScreenRow } from "@/lib/academy/lessons/payload/types";
import { getSkillRegistryRecord } from "@/lib/skills/skills-registry";
import {
  masterAudioObjectName,
  masterImageObjectName,
  resolveAcademyAudioUrl,
  resolveAcademyImageUrl,
} from "@/lib/academy/lessons/payload/master/media-url";
import { academyMediaBase, mediaBaseName } from "@/lib/academy/media/academy-media";
import { lessonImageSrcs } from "@/lib/academy/lessons/lesson-image-srcs";
import {
  mapPayloadScreen,
  resolvePayloadLesson,
} from "@/lib/academy/lessons/payload/map-payload-lesson";
import { lessonMetaFromNotes } from "@/lib/academy/lessons/payload/master/note-lesson-meta";
import { payloadGameDropsNamedPicture } from "@/lib/academy/lessons/resolve-lesson-screen-illustration";

export const MASTER_WORKBOOK_PATH = path.join(
  process.cwd(),
  "lib/academy/lessons/payload/source/master/module-1-screens.xlsx",
);

/** Workbook with Module 1 and Module 2 tabs for every cohort. */
export const ALL_COHORTS_WORKBOOK_PATH = path.join(
  process.cwd(),
  "lib/academy/lessons/payload/source/master/academy-screens-all-cohorts.xlsx",
);

/**
 * Module 1 keeps its current workbook. A later module is read from the
 * all-cohorts workbook unless the tool is given `--workbook`.
 */
export function masterWorkbookPath(moduleNumber: number): string {
  return moduleNumber === 1 ? MASTER_WORKBOOK_PATH : ALL_COHORTS_WORKBOOK_PATH;
}

/** Used when a file build has no Supabase URL. Publish with a real URL replaces it. */
export const MASTER_PAYLOAD_PLACEHOLDER_MEDIA_BASE = "https://example.invalid/academy-media";

export { MASTER_PAYLOAD_SCHEMA_VERSION } from "@/lib/academy/lessons/payload/master/schema-version";

export type MasterReadOptions = {
  /** Module to read. Its tabs are `M<n> Explorer`, `M<n> Pathfinder`, `M<n> Maverick`. */
  moduleNumber?: number;
  /** Bucket base for audio URLs. Defaults to `academyMediaBase()`. */
  mediaBase?: string;
  /**
   * Object paths in the bucket (`images/<name>`, `audio/<name>`). When given,
   * any picture or clip not in this set is reported in `missing`.
   */
  knownMedia?: ReadonlySet<string>;
};

const GAME_TYPES = new Set([
  "word-drop",
  "true-false",
  "drag-to-target",
  "savings-goal",
  "binary-choice",
  "multiple-choice",
  "tap-reveal",
  "bucket-sort",
  "spotlight-rounds",
  "rank-order",
  "link-match",
  "allocation-slider",
  "budget-select",
  "hold-to-fill",
  "scenario-beat",
  "completion",
]);

const COHORTS: MasteryCohort[] = ["explorer", "pathfinder", "maverick"];

export type MasterRowIssue = {
  sheet: string;
  row: number;
  reason: string;
};

export type MissingMasterAsset = {
  sheet: string;
  row: number;
  kind: "audio" | "image";
  name: string;
};

export type MasterModule = {
  moduleNumber: number;
  /** Bucket base the audio URLs were built with. */
  mediaBase: string;
  /** Every bucket object the module plays, `images/<name>` and `audio/<name>`. */
  media: { images: string[]; audio: string[] };
  byCohort: Record<MasteryCohort, LessonPayload[]>;
  missing: MissingMasterAsset[];
  /**
   * Cells the shared templates could not use. They do not reject the module.
   * `issues` does. Module 1's current workbook has none.
   */
  unmapped: MasterRowIssue[];
  /** Any entry rejects the whole module. The last good publish stays current. */
  issues: MasterRowIssue[];
  contentHash: string;
};

const FOLLOW_LINE = "Are you ready? Let's go!";

function cell(values: readonly string[], index: number): string {
  return (values[index] ?? "").trim();
}

function headerIndex(headers: readonly string[], name: string): number {
  const target = name.trim().toLowerCase();
  return headers.findIndex((header) => header.trim().toLowerCase() === target);
}

function requireHeader(
  issues: MasterRowIssue[],
  sheet: string,
  headers: readonly string[],
  name: string,
): number {
  const index = headerIndex(headers, name);
  if (index < 0) {
    issues.push({ sheet, row: 1, reason: `Missing column "${name}".` });
  }
  return index;
}

function mirror(value: string): PayloadCohortCopy {
  return { explorer: value, pathfinder: value, maverick: value };
}

function sheetFor(sheets: readonly WorkbookSheet[], pattern: RegExp): WorkbookSheet | undefined {
  return sheets.find((sheet) => pattern.test(sheet.name.trim()) && !/^notes\b/i.test(sheet.name.trim()));
}

/** "M1 Explorer". Older workbooks used "Explorer M1"; that name is still accepted. */
function moduleTabName(moduleNumber: number, cohort: MasteryCohort): string {
  return `M${moduleNumber} ${cohort.charAt(0).toUpperCase()}${cohort.slice(1)}`;
}

function moduleCohortSheet(
  sheets: readonly WorkbookSheet[],
  moduleNumber: number,
  cohort: MasteryCohort,
): WorkbookSheet | undefined {
  const current = new RegExp(`^M${moduleNumber}\\s+${cohort}$`, "i");
  const legacy = new RegExp(`^${cohort}\\s+M${moduleNumber}$`, "i");
  return (
    sheets.find((sheet) => current.test(sheet.name.trim())) ??
    sheets.find((sheet) => legacy.test(sheet.name.trim()))
  );
}

function pictureCell(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "not allowed") return "";
  return trimmed;
}

function beatId(fileName: string, row: number): string {
  const stem = fileName.replace(/\.[^.]+$/, "");
  const hashed = stem.match(/^(.*)-[0-9a-f]{8}$/i);
  if (hashed?.[1]) return hashed[1];
  if (stem) return stem;
  return `scenario-beat-${row}`;
}

function splitFollow(text: string): { narrative: string; follow: string } {
  const lines = text.split("\n");
  const last = lines[lines.length - 1]?.trim() ?? "";
  if (last === FOLLOW_LINE && lines.length > 1) {
    return { narrative: lines.slice(0, -1).join("\n").trim(), follow: last };
  }
  return { narrative: text.trim(), follow: "" };
}

function scenarioSettings(input: {
  id: string;
  audioUrl?: string;
  brief: string;
  follow: string;
  credit: boolean;
}): string {
  const lines = [`ID: ${input.id}`];
  if (input.audioUrl) {
    lines.push(`AUDIO: ${input.audioUrl}`, "AUDIO_MS: 0");
  }
  if (input.brief) lines.push(`IMAGE_BRIEF: ${input.brief}`);
  if (input.credit) lines.push(`CREDIT: ${STORY_CREDIT}`);
  if (input.follow) lines.push(`FOLLOW: ${input.follow}`);
  return lines.join("\n");
}

const EMPTY_COHORTS: Record<MasteryCohort, LessonPayload[]> = {
  explorer: [],
  pathfinder: [],
  maverick: [],
};

export function readMasterModule(bytes: Uint8Array, options: MasterReadOptions = {}): MasterModule {
  return masterModuleFromSheets(readWorkbookSheets(bytes), options);
}

type ReadContext = {
  moduleNumber: number;
  mediaBase: string;
  knownMedia?: ReadonlySet<string>;
  images: Set<string>;
  audio: Set<string>;
};

export function masterModuleFromSheets(
  sheets: readonly WorkbookSheet[],
  options: MasterReadOptions = {},
): MasterModule {
  const moduleNumber = options.moduleNumber ?? 1;
  const mediaBase = (options.mediaBase ?? academyMediaBase()).trim().replace(/\/+$/, "");
  const context: ReadContext = {
    moduleNumber,
    mediaBase,
    knownMedia: options.knownMedia,
    images: new Set(),
    audio: new Set(),
  };
  const issues: MasterRowIssue[] = [];
  const missing: MissingMasterAsset[] = [];
  const unmapped: MasterRowIssue[] = [];
  const screenRows = new Map<string, number>();
  const noteFallback = new Set<string>();
  const empty = (): MasterModule => ({
    moduleNumber,
    mediaBase,
    media: { images: [], audio: [] },
    byCohort: EMPTY_COHORTS,
    missing,
    unmapped,
    issues,
    contentHash: "",
  });
  if (!Number.isInteger(moduleNumber) || moduleNumber < 1) {
    issues.push({ sheet: "Lesson Details", row: 1, reason: "Module number must be 1 or more." });
    return empty();
  }
  if (!mediaBase) {
    issues.push({
      sheet: "Lesson Details",
      row: 1,
      reason: "No media base. Set NEXT_PUBLIC_ACADEMY_MEDIA_BASE or NEXT_PUBLIC_SUPABASE_URL.",
    });
    return empty();
  }
  const byCohort: Record<MasteryCohort, LessonPayload[]> = {
    explorer: [],
    pathfinder: [],
    maverick: [],
  };

  const details = sheetFor(sheets, /^lesson details$/i);
  if (!details) {
    issues.push({ sheet: "Lesson Details", row: 1, reason: "Lesson Details sheet is missing." });
  }
  for (const cohort of COHORTS) {
    const sheet = moduleCohortSheet(sheets, moduleNumber, cohort);
    if (!sheet) {
      const expected = moduleTabName(moduleNumber, cohort);
      issues.push({ sheet: expected, row: 1, reason: `No sheet named "${expected}".` });
    }
  }
  if (issues.length > 0 || !details) return empty();

  const detailLessons = readLessonDetails(details, moduleNumber, issues);
  for (const cohort of COHORTS) {
    const sheet = moduleCohortSheet(sheets, moduleNumber, cohort);
    if (!sheet) continue;
    byCohort[cohort] = readCohortSheet(
      sheet,
      cohort,
      detailLessons,
      issues,
      unmapped,
      missing,
      screenRows,
      noteFallback,
      context,
    );
  }

  if (issues.length > 0) return empty();
  addPlayerPictures(byCohort, missing, context);
  recordPlayGaps(byCohort, screenRows, unmapped, noteFallback, moduleNumber);
  // The media list is part of the hash, so a reader change that names more
  // pictures stores a fresh version even when no cell changed.
  const contentHash = createHash("sha256")
    .update(JSON.stringify({ byCohort, images: [...context.images].sort(), audio: [...context.audio].sort() }))
    .digest("hex");
  return {
    moduleNumber,
    mediaBase,
    media: {
      images: [...context.images].sort(),
      audio: [...context.audio].sort(),
    },
    byCohort,
    missing,
    unmapped,
    issues,
    contentHash,
  };
}

/**
 * Pictures the player asks for that no Image cell names: drag-to-target art
 * from SOURCE / TARGET / ITEM / IMAGE settings and the close-screen portrait.
 * Uses the same mapper and preload list as the player, so the media list and
 * the missing-media check match what a lesson requests.
 */
function addPlayerPictures(
  byCohort: Record<MasteryCohort, LessonPayload[]>,
  missing: MissingMasterAsset[],
  context: ReadContext,
): void {
  for (const cohort of COHORTS) {
    for (const lesson of byCohort[cohort]) {
      let srcs: string[];
      try {
        const content = resolvePayloadLesson(lesson, cohort, lesson.lessonNumber);
        srcs = lessonImageSrcs(content.screens, content.characterName);
      } catch {
        // A row the mapper refuses fails the page's own check. Nothing to add here.
        continue;
      }
      for (const src of srcs) {
        if (/^https?:\/\//i.test(src)) continue;
        const name = mediaBaseName(src);
        if (!name) continue;
        const objectPath = `images/${name}`;
        if (context.images.has(objectPath)) continue;
        context.images.add(objectPath);
        if (context.knownMedia && !context.knownMedia.has(objectPath)) {
          missing.push({
            sheet: moduleTabName(context.moduleNumber, cohort),
            row: 0,
            kind: "image",
            name,
          });
        }
      }
    }
  }
}

type DetailLesson = {
  row: number;
  title: string;
  level: number;
  lead: string;
  support: string;
  skillName: string;
  skillId: string;
};

function readLessonDetails(
  sheet: WorkbookSheet,
  expectedModule: number,
  issues: MasterRowIssue[],
): Map<string, DetailLesson> {
  const header = sheet.rows[0]?.values ?? [];
  const cohortCol = requireHeader(issues, sheet.name, header, "Cohort");
  const moduleCol = requireHeader(issues, sheet.name, header, "Module Number");
  const lessonCol = requireHeader(issues, sheet.name, header, "Lesson Number");
  const titleCol = requireHeader(issues, sheet.name, header, "Lesson Title");
  const levelCol = requireHeader(issues, sheet.name, header, "Level");
  const leadCol = requireHeader(issues, sheet.name, header, "Main Character");
  const supportCol = headerIndex(header, "Support Character");
  const skillNameCol = requireHeader(issues, sheet.name, header, "Skill Name");
  const skillIdCol = requireHeader(issues, sheet.name, header, "Skill ID");
  const found = new Map<string, DetailLesson>();
  if (issues.some((issue) => issue.sheet === sheet.name && issue.row === 1)) return found;

  for (const entry of sheet.rows.slice(1)) {
    const cohortName = cell(entry.values, cohortCol).toLowerCase();
    const cohort = COHORTS.find((item) => item === cohortName);
    const lessonNumber = Number(cell(entry.values, lessonCol));
    const moduleNumber = Number(cell(entry.values, moduleCol));
    const title = cell(entry.values, titleCol);
    const lead = cell(entry.values, leadCol);
    const skillName = cell(entry.values, skillNameCol);
    const skillId = cell(entry.values, skillIdCol);
    const level = Number(cell(entry.values, levelCol));
    if (!Number.isInteger(moduleNumber) || moduleNumber < 1) {
      issues.push({ sheet: sheet.name, row: entry.row, reason: "Module Number must be a whole number, 1 or more." });
      continue;
    }
    // Lesson Details lists every module. Only this module's rows are read.
    if (moduleNumber !== expectedModule) continue;
    if (!cohort) {
      issues.push({ sheet: sheet.name, row: entry.row, reason: "Cohort must be Explorer, Pathfinder, or Maverick." });
      continue;
    }
    if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 9) {
      issues.push({ sheet: sheet.name, row: entry.row, reason: "Lesson Number must be 1 through 9." });
      continue;
    }
    if (!title || !lead) {
      issues.push({
        sheet: sheet.name,
        row: entry.row,
        reason: "Lesson Title and Main Character are required.",
      });
      continue;
    }
    if (skillId && !getSkillRegistryRecord(skillId)) {
      issues.push({ sheet: sheet.name, row: entry.row, reason: `Unknown Skill ID "${skillId}".` });
      continue;
    }
    const key = `${cohort}:${lessonNumber}`;
    if (found.has(key)) {
      issues.push({ sheet: sheet.name, row: entry.row, reason: `Duplicate ${cohort} lesson ${lessonNumber}.` });
      continue;
    }
    found.set(key, {
      row: entry.row,
      title,
      level: Number.isFinite(level) && level > 0 ? level : 1,
      lead,
      support: supportCol >= 0 ? cell(entry.values, supportCol) : "",
      skillName,
      skillId,
    });
  }

  return found;
}

function readCohortSheet(
  sheet: WorkbookSheet,
  cohort: MasteryCohort,
  details: Map<string, DetailLesson>,
  issues: MasterRowIssue[],
  unmapped: MasterRowIssue[],
  missing: MissingMasterAsset[],
  screenRows: Map<string, number>,
  noteFallback: Set<string>,
  context: ReadContext,
): LessonPayload[] {
  const header = sheet.rows[0]?.values ?? [];
  const moduleCol = requireHeader(issues, sheet.name, header, "Module Number");
  const lessonCol = requireHeader(issues, sheet.name, header, "Lesson Number");
  const screenCol = requireHeader(issues, sheet.name, header, "Screen");
  const gameCol = requireHeader(issues, sheet.name, header, "Game Type");
  const textCol = header.findIndex((item) => item.trim().toLowerCase().endsWith("text"));
  const imageCol = header.findIndex((item) => /image$/i.test(item.trim()) && !/name$/i.test(item.trim()));
  const settingsCol = header.findIndex((item) => item.trim().toLowerCase().endsWith("settings"));
  const errorCol = header.findIndex((item) => item.trim().toLowerCase().startsWith("error"));
  const briefCol = headerIndex(header, "Image Name");
  const audioCol = headerIndex(header, "Audio File Name");
  const notesCol = headerIndex(header, "Notes");
  if (textCol < 0) issues.push({ sheet: sheet.name, row: 1, reason: "Missing a Text column." });
  if (imageCol < 0) issues.push({ sheet: sheet.name, row: 1, reason: "Missing an Image column." });
  if (settingsCol < 0) issues.push({ sheet: sheet.name, row: 1, reason: "Missing a Settings column." });
  if (audioCol < 0) issues.push({ sheet: sheet.name, row: 1, reason: 'Missing column "Audio File Name".' });
  if (issues.some((issue) => issue.sheet === sheet.name)) return [];

  const lessons = new Map<number, PayloadScreenRow[]>();
  const notesByLesson = new Map<number, string[]>();
  const firstRowByLesson = new Map<number, number>();
  let currentLesson = 0;

  for (const entry of sheet.rows.slice(1)) {
    const lessonCell = cell(entry.values, lessonCol);
    const moduleNumber = Number(cell(entry.values, moduleCol));
    if (moduleNumber !== context.moduleNumber) {
      issues.push({
        sheet: sheet.name,
        row: entry.row,
        reason: `Module Number must be ${context.moduleNumber} on this tab.`,
      });
      continue;
    }
    const text = cell(entry.values, textCol);
    const imageRaw = cell(entry.values, imageCol);
    const image = pictureCell(imageRaw);
    if (!image) {
      unmapped.push({
        sheet: sheet.name,
        row: entry.row,
        reason:
          imageRaw.toLowerCase() === "not allowed"
            ? 'Image cell is "not allowed", so no picture is stored.'
            : "Image cell is blank, so no picture is stored.",
      });
    }
    const audioName = cell(entry.values, audioCol);
    const brief = briefCol >= 0 ? cell(entry.values, briefCol) : "";

    const gameTypeRaw = cell(entry.values, gameCol).toLowerCase();
    const settingsRaw = settingsCol >= 0 ? cell(entry.values, settingsCol) : "";
    const imageObject = image ? masterImageObjectName(image) : undefined;
    const audioObject = audioName ? masterAudioObjectName(audioName) : undefined;
    if (image && !payloadGameDropsNamedPicture(gameTypeRaw, settingsRaw)) {
      if (!imageObject) {
        missing.push({ sheet: sheet.name, row: entry.row, kind: "image", name: image });
      } else {
        context.images.add(`images/${imageObject}`);
        if (context.knownMedia && !context.knownMedia.has(`images/${imageObject}`)) {
          missing.push({ sheet: sheet.name, row: entry.row, kind: "image", name: imageObject });
        }
      }
    }
    if (audioName) {
      if (!audioObject) {
        missing.push({ sheet: sheet.name, row: entry.row, kind: "audio", name: audioName });
      } else {
        context.audio.add(`audio/${audioObject}`);
        if (context.knownMedia && !context.knownMedia.has(`audio/${audioObject}`)) {
          missing.push({ sheet: sheet.name, row: entry.row, kind: "audio", name: audioObject });
        }
      }
    }

    if (lessonCell.toLowerCase() === "scenario beat") {
      if (!text) {
        issues.push({ sheet: sheet.name, row: entry.row, reason: "Scenario beat has no text." });
        continue;
      }
      const lessonNumber = currentLesson || 1;
      const spoken = splitFollow(text);
      const audioUrl = audioName ? resolveAcademyAudioUrl(audioName, context.mediaBase) : undefined;
      const imageUrl = image ? resolveAcademyImageUrl(image, context.mediaBase) : undefined;
      const row: PayloadScreenRow = {
        screenNumber: 0,
        screenLabel: beatId(audioName, entry.row),
        gameType: "scenario-beat",
        text: mirror(spoken.narrative),
        image: mirror(imageUrl ? image : ""),
        settings: mirror(
          scenarioSettings({
            id: beatId(audioName, entry.row),
            audioUrl,
            brief: imageUrl ? brief : "",
            follow: spoken.follow,
            credit: false,
          }),
        ),
        error: mirror(""),
      };
      const screens = lessons.get(lessonNumber) ?? [];
      screens.push(row);
      lessons.set(lessonNumber, screens);
      screenRows.set(`${cohort}:${lessonNumber}:${row.screenLabel}`, entry.row);
      continue;
    }

    const lessonNumber = Number(lessonCell);
    const gameType = cell(entry.values, gameCol).toLowerCase();
    const screenLabel = cell(entry.values, screenCol);
    if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 9) {
      issues.push({ sheet: sheet.name, row: entry.row, reason: "Lesson Number must be 1 through 9 or Scenario Beat." });
      continue;
    }
    if (!GAME_TYPES.has(gameType)) {
      issues.push({
        sheet: sheet.name,
        row: entry.row,
        reason: gameType ? `Unknown game type "${gameType}".` : "Game Type is blank.",
      });
      continue;
    }
    if (!screenLabel) {
      issues.push({ sheet: sheet.name, row: entry.row, reason: "Screen is blank." });
      continue;
    }
    currentLesson = lessonNumber;
    if (!firstRowByLesson.has(lessonNumber)) firstRowByLesson.set(lessonNumber, entry.row);
    if (notesCol >= 0) {
      const note = cell(entry.values, notesCol);
      if (note) {
        const notes = notesByLesson.get(lessonNumber) ?? [];
        notes.push(note);
        notesByLesson.set(lessonNumber, notes);
      }
    }
    const screenNumber = Number.parseInt(screenLabel, 10);
    const screens = lessons.get(lessonNumber) ?? [];
    screens.push({
      screenNumber: Number.isFinite(screenNumber) ? screenNumber : screens.length + 1,
      screenLabel,
      gameType,
      text: mirror(text),
      image: mirror(image && resolveAcademyImageUrl(image, context.mediaBase) ? image : ""),
      settings: mirror(cell(entry.values, settingsCol)),
      error: mirror(errorCol >= 0 ? cell(entry.values, errorCol) : ""),
    });
    lessons.set(lessonNumber, screens);
    screenRows.set(`${cohort}:${lessonNumber}:${screenLabel}`, entry.row);
  }

  if (issues.some((issue) => issue.sheet === sheet.name)) return [];

  try {
    rehomeBetweenLessonBeats(lessons);
  } catch (error) {
    issues.push({
      sheet: sheet.name,
      row: 1,
      reason: error instanceof Error ? error.message : "Could not place story beats.",
    });
    return [];
  }
  const payloads: LessonPayload[] = [];
  for (let lessonNumber = 1; lessonNumber <= 9; lessonNumber += 1) {
    const screens = creditOpeningBeat(lessons.get(lessonNumber) ?? []);
    const meta = lessonMetaFor(
      cohort,
      lessonNumber,
      details,
      notesByLesson.get(lessonNumber) ?? [],
      firstRowByLesson.get(lessonNumber) ?? 1,
      sheet.name,
      unmapped,
      noteFallback,
    );
    if (screens.length === 0) {
      issues.push({
        sheet: sheet.name,
        row: 1,
        reason: `Lesson ${lessonNumber} has no screens.`,
      });
      continue;
    }
    const moduleName =
      ACADEMY_MODULE_TITLES[context.moduleNumber as AcademyLevelId] ?? ACADEMY_MODULE_TITLES[1];
    payloads.push({
      moduleNumber: context.moduleNumber,
      lessonNumber,
      lessonTitle: meta.title,
      moduleName,
      level: meta.level,
      characters: {
        explorer: meta.lead,
        pathfinder: meta.lead,
        maverick: meta.lead,
        support: meta.support,
      },
      skillName: meta.skillName,
      skillId: meta.skillId,
      screens,
    });
  }
  if (issues.some((issue) => issue.sheet === sheet.name)) return [];
  return payloads;
}

function lessonMetaFor(
  cohort: MasteryCohort,
  lessonNumber: number,
  details: Map<string, DetailLesson>,
  notes: readonly string[],
  noteRow: number,
  sheetName: string,
  unmapped: MasterRowIssue[],
  noteFallback: Set<string>,
): DetailLesson {
  const fromDetails = details.get(`${cohort}:${lessonNumber}`);
  if (fromDetails) return fromDetails;
  noteFallback.add(`${cohort}:${lessonNumber}`);

  const parsed = lessonMetaFromNotes(notes.join("\n"));
  if (!parsed.title) {
    unmapped.push({
      sheet: sheetName,
      row: noteRow,
      reason: `Lesson ${lessonNumber} has no lesson title in Lesson Details or Notes.`,
    });
  }
  if (!parsed.lead) {
    unmapped.push({
      sheet: sheetName,
      row: noteRow,
      reason: `Lesson ${lessonNumber} has no Main Character in Lesson Details or Notes.`,
    });
  }
  if (!parsed.skillName) {
    const reason =
      parsed.skillHint === "numbered"
        ? `Lesson ${lessonNumber} Notes say Skill ${parsed.skillNumber} but do not give a skill name or skill id.`
        : parsed.skillHint === "all"
          ? `Lesson ${lessonNumber} Notes say all three skills but do not give a skill name or skill id.`
          : `Lesson ${lessonNumber} has no skill name or skill id in Lesson Details or Notes.`;
    unmapped.push({ sheet: sheetName, row: noteRow, reason });
  }
  unmapped.push({
    sheet: "Lesson Details",
    row: 1,
    reason:
      `No ${cohort} lesson ${lessonNumber} row. Skill ID is blank. ` +
      "Level is not in the workbook, so the reader fallback is 1. Support Character is blank.",
  });
  return {
    row: noteRow,
    title: parsed.title,
    level: 1,
    lead: parsed.lead,
    support: "",
    skillName: parsed.skillName,
    skillId: "",
  };
}

function screenLabelFromResolveError(message: string): string | undefined {
  const screen = /^Screen (\S+)/.exec(message);
  if (screen?.[1]) return screen[1];
  return /screen (\S+) \(/.exec(message)?.[1];
}

/**
 * Play-time gaps the shared templates leave behind. A thrown screen stays in
 * the payload as authored text. It is listed here with its sheet row.
 */
function recordPlayGaps(
  byCohort: Record<MasteryCohort, LessonPayload[]>,
  screenRows: ReadonlyMap<string, number>,
  unmapped: MasterRowIssue[],
  noteFallback: ReadonlySet<string>,
  moduleNumber: number,
): void {
  for (const cohort of COHORTS) {
    for (const lesson of byCohort[cohort]) {
      const sheet = moduleTabName(moduleNumber, cohort);
      const fromNotes = noteFallback.has(`${cohort}:${lesson.lessonNumber}`);
      for (const row of lesson.screens) {
        if (!fromNotes || row.gameType !== "completion") continue;
        const excelRow = screenRows.get(`${cohort}:${lesson.lessonNumber}:${row.screenLabel}`) ?? 0;
        try {
          const screen = mapPayloadScreen(row, cohort, {
            skillId: lesson.skillId,
            skillName: lesson.skillName,
            lessonNumber: lesson.lessonNumber,
            leadCharacter: lesson.characters[cohort],
          });
          if (screen.type !== "completion" || screen.suppressMedal || screen.medalId) continue;
          const image = row.image[cohort].trim();
          const imageNote = image
            ? `Image "${image}" is not a medal file.`
            : "Image cell is blank.";
          unmapped.push({
            sheet,
            row: excelRow,
            reason:
              `Completion MEDAL cannot choose a medal file. ${imageNote} ` +
              "Skill ID is blank, so the template has no skill number.",
          });
        } catch (error) {
          unmapped.push({
            sheet,
            row: excelRow,
            reason: error instanceof Error ? error.message : "Completion screen could not be mapped.",
          });
        }
      }
      try {
        resolvePayloadLesson(lesson, cohort, lesson.lessonNumber);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Lesson could not be mapped.";
        const label = screenLabelFromResolveError(message);
        unmapped.push({
          sheet,
          row: label
            ? (screenRows.get(`${cohort}:${lesson.lessonNumber}:${label}`) ?? 0)
            : 0,
          reason: message,
        });
      }
    }
  }
}

function creditOpeningBeat(screens: PayloadScreenRow[]): PayloadScreenRow[] {
  const index = screens.findIndex(
    (screen) =>
      screen.gameType === "scenario-beat" && /(?:^|\n)AUDIO:/.test(screen.settings.explorer),
  );
  if (index < 0) return screens;
  return screens.map((screen, screenIndex) => {
    if (screenIndex !== index) return screen;
    const current = screen.settings.explorer;
    if (current.includes("CREDIT:")) return screen;
    return { ...screen, settings: mirror(`${current}\nCREDIT: ${STORY_CREDIT}`) };
  });
}

/** Read a workbook file from disk. Used by the publish tool, never by a request. */
export function readMasterWorkbookFile(
  workbookPath: string = MASTER_WORKBOOK_PATH,
  options: MasterReadOptions = {},
): MasterModule {
  return readMasterModule(readFileSync(workbookPath), options);
}
