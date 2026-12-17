/**
 * Learner-facing strings that are not already a field on one task screen.
 * The bundled seed embeds this object. A database payload carries the same
 * shape when LAUNCHPAD_CONTENT_DB is on. Screens read it. They do not
 * repeat the words.
 */

export type WorkbookTemplateField = { id: string; label: string; wide?: boolean };

export type WorkbookLedgerExample = {
  values: Readonly<Record<string, string>>;
  ticks?: Readonly<Record<string, string>>;
};

export type WorkbookTemplatePage = {
  id: string;
  title: string;
  /** Poster pages use the templates.poster block. Form pages are write-in sheets. */
  kind?: "poster";
  scribble?: string;
  lead?: string;
  subhead?: string;
  intro?: string;
  tip?: string;
  jobTitle?: string;
  wrapTitle?: string;
  fields?: readonly WorkbookTemplateField[];
  wrapFields?: readonly WorkbookTemplateField[];
  ticks?: readonly WorkbookTemplateField[];
  /** Learner rows saved under answerKey. Example rows are sample data, not a student's orders. */
  ledger?: boolean;
  answerKey?: string;
  exampleLabel?: string;
  addRow?: string;
  exampleRows?: readonly WorkbookLedgerExample[];
};

import type { LAUNCHPAD_SURFACE_COPY } from "@/lib/launchpad/kits/own/dog-walking/surface-copy";
import { LEGACY_PAYLOAD_SURFACE, NO_PAYLOAD_SURFACE } from "@/lib/launchpad/kits/registry";

/**
 * TEST COPY: the loaded venture's surface, as the payload has it. A kit payload
 * is complete (the validator fails a missing slot or token), so nothing falls
 * back. Only a payload saved before kit art (legacy, always dog walking) gets
 * its missing sections from the reference kit. No payload at all (load error,
 * unit tests) gets the registry's no-payload surface.
 */
export function surfaceCopyFrom(loaded: unknown, legacy = false): LaunchpadSurfaceCopy {
  if (!loaded || typeof loaded !== "object") return NO_PAYLOAD_SURFACE as LaunchpadSurfaceCopy;
  if (!legacy) return loaded as LaunchpadSurfaceCopy;
  const base = LEGACY_PAYLOAD_SURFACE as LaunchpadSurfaceCopy;
  const source = loaded as Record<string, unknown>;
  const merged: Record<string, unknown> = { ...base };
  for (const key of Object.keys(base)) {
    const fallback = (base as Record<string, unknown>)[key];
    const incoming = source[key];
    if (fallback && typeof fallback === "object" && incoming && typeof incoming === "object" && !Array.isArray(incoming)) {
      merged[key] = { ...fallback, ...(incoming as Record<string, unknown>) };
    }
  }
  return merged as LaunchpadSurfaceCopy;
}

export type LaunchpadSurfaceCopy = typeof LAUNCHPAD_SURFACE_COPY;
