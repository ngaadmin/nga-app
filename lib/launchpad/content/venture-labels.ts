import { LEGACY_PAYLOAD_ART, NO_PAYLOAD_SURFACE, isLegacyPayload } from "@/lib/launchpad/kits/registry";
import { surfaceCopyFrom, type LaunchpadSurfaceCopy } from "@/lib/launchpad/content/surface-copy";
/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Labels and catalogs read
 * from the loaded venture payload, so screens and workbook sheets that look up
 * a saved option id show that business's words instead of the dog walking
 * constants in code. The code constants stay as the fallback for old answers.
 *
 * The venture flow activates the payload it is showing. Lookups then read the
 * active venture first.
 */
import type { LaunchpadVenturePayload } from "@/lib/launchpad/content/types";

export type VentureCatalog = {
  serviceId: string;
  packages: readonly { id: string; label: string }[];
  extras: readonly { id: string; label: string }[];
  jobPhrase?: string;
};

type VentureLabels = {
  ventureId: string;
  labels: Map<string, string>;
  services: Map<string, string>;
  catalogs: VentureCatalog[];
  hooks: Map<string, string>;
  proofs: Map<string, string>;
  /** Dog walking art name to this business's art name (for example paw to art-tbc). */
  art: Record<string, string>;
  /** Agree-the-job section titles by section id, from the payload. */
  agreeTitles: Map<string, string>;
  /** Workbook line starts, from the payload's deliver and wrap screens (before the blank). */
  deliverBefore: string | null;
  feedbackLead: string | null;
  surface: LaunchpadSurfaceCopy;
  legacy: boolean;
};

const cache = new WeakMap<object, VentureLabels>();
let active: VentureLabels | null = null;

type Row = { id?: unknown; label?: unknown };

function rows(value: unknown): { id: string; label: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row: Row) =>
    row && typeof row.id === "string" && typeof row.label === "string" ? [{ id: row.id, label: row.label }] : [],
  );
}

function build(payload: LaunchpadVenturePayload): VentureLabels {
  const out: VentureLabels = {
    ventureId: payload.ventureId,
    labels: new Map(),
    services: new Map(),
    catalogs: [],
    hooks: new Map(),
    proofs: new Map(),
    art: { ...(payload.art ?? LEGACY_PAYLOAD_ART) },
    agreeTitles: new Map(),
    deliverBefore: null,
    feedbackLead: null,
    surface: surfaceCopyFrom(payload.surface, isLegacyPayload(payload)),
    legacy: isLegacyPayload(payload),
  };
  const put = (list: { id: string; label: string }[]) => {
    for (const row of list) if (!out.labels.has(row.id)) out.labels.set(row.id, row.label);
  };
  for (const floor of payload.floors)
    for (const silver of floor.silvers)
      for (const bronze of silver.bronzes)
        for (const task of bronze.tasks)
          for (const screen of task.screens as readonly Record<string, unknown>[]) {
            if (screen.type === "choice-capture" && screen.answerKey === "l1-offer") {
              for (const row of rows(screen.options)) out.services.set(row.id, row.label);
            }
            if (screen.type === "offer-loop" && Array.isArray(screen.catalogs)) {
              for (const raw of screen.catalogs as Record<string, unknown>[]) {
                if (typeof raw.serviceId !== "string") continue;
                const catalog = {
                  serviceId: raw.serviceId,
                  packages: rows(raw.packages),
                  extras: rows(raw.extras),
                  ...(typeof raw.jobPhrase === "string" ? { jobPhrase: raw.jobPhrase } : {}),
                };
                out.catalogs.push(catalog);
                put(catalog.packages);
                put(catalog.extras);
              }
              put(rows(screen.times));
            }
            if (screen.type === "product-sell-upgrade") {
              put(rows(screen.formats));
              put(rows(screen.upgrades));
            }
            if (screen.type === "competitor-check") {
              put(rows(screen.addons));
              put(rows(screen.ideas));
            }
            // TEST COPY: the workbook reads the agree-the-job titles and the deliver/wrap lines from the payload.
            if (Array.isArray(screen.agreeSections)) {
              for (const row of screen.agreeSections as { id?: unknown; title?: unknown }[]) {
                if (row && typeof row.id === "string" && typeof row.title === "string") out.agreeTitles.set(row.id, row.title);
              }
            }
            if (Array.isArray(screen.deliverBlocks)) {
              const lead = (screen.deliverBlocks as { lead?: unknown }[]).map((b) => b?.lead).find((l): l is string => typeof l === "string" && l.includes("{pick}"));
              if (lead) out.deliverBefore = lead.slice(0, lead.indexOf("{pick}"));
            }
            const feedback = screen.feedback as { lead?: unknown } | undefined;
            if (feedback && typeof feedback.lead === "string") out.feedbackLead = feedback.lead.replace(/\s*by:\s*$/, " ");
            if (screen.type === "sales" && screen.step === "materials") {
              for (const row of rows(screen.hooks)) out.hooks.set(row.id, row.label);
              for (const row of rows(screen.proofs)) out.proofs.set(row.id, row.label);
            }
          }
  return out;
}

/** Make this payload the one lookups read. Cheap to call on every render. */
export function activateVentureLabels(payload: LaunchpadVenturePayload | null | undefined): void {
  if (!payload) return;
  let found = cache.get(payload);
  if (!found) {
    found = build(payload);
    cache.set(payload, found);
  }
  active = found;
}

/** Test hook. */
export function clearVentureLabels(): void {
  active = null;
}

export function activeVentureId(): string | null {
  return active?.ventureId ?? null;
}

/** Package, extra, time, competitor add-on or idea label from the active payload. */
export function activeChipLabel(id: string): string | undefined {
  return active?.labels.get(id);
}

/** Level 1 service name (for example "Dog walking") from the active payload. */
export function activeServiceLabel(id: string): string | undefined {
  return active?.services.get(id);
}

export function activeCatalogFor(serviceId: string): VentureCatalog | undefined {
  return active?.catalogs.find((row) => row.serviceId === serviceId);
}

export function activeCatalogs(): readonly VentureCatalog[] {
  return active?.catalogs ?? [];
}

export function activeHookLabel(id: string): string | undefined {
  return active?.hooks.get(id);
}

/**
 * TEST COPY: a business-specific image file (poster, tracker) for the active venture,
 * from its payload art. A download link keeps its ?download= part.
 */
export function activeArtFile(key: string, original: string): string {
  const swap = active?.art[key];
  if (!swap || swap === key) return original;
  // A payload that set its own file keeps it. The kit art fills the shared placeholder (and every file of a legacy payload).
  if (!active?.legacy && !original.startsWith("/launchpad/placeholders/")) return original;
  const query = original.indexOf("?");
  return query >= 0 ? swap + original.slice(query) : swap;
}

/** The active kit's art for an art role (a file path or a shared scribble name). Unknown names come back as they are. */
export function activeArtName(name: string): string {
  return active?.art[name] ?? name;
}

/** Agree-the-job section title from the active payload. */
export function activeAgreeTitle(id: string): string | undefined {
  return active?.agreeTitles.get(id);
}

/** "I will contact the customer to confirm the agreed details of the job " from the active payload. */
export function activeDeliverBefore(): string | undefined {
  return active?.deliverBefore ?? undefined;
}

/** "I will ask the customer for feedback or a short review " from the active payload. */
export function activeFeedbackLead(): string | undefined {
  return active?.feedbackLead ?? undefined;
}

/** Level 1 service ids of the active payload, in order. */
export function activeServiceIds(): readonly string[] {
  return active ? [...active.services.keys()] : [];
}

export function activeProofLabel(id: string): string | undefined {
  return active?.proofs.get(id);
}

/** TEST COPY: the active payload's surface copy (the no-payload surface when nothing is loaded). */
export function activeSurface(): LaunchpadSurfaceCopy {
  return active?.surface ?? (NO_PAYLOAD_SURFACE as LaunchpadSurfaceCopy);
}
