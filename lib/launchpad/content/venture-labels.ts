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
    art: { ...(payload.art ?? {}) },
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
                const catalog = { serviceId: raw.serviceId, packages: rows(raw.packages), extras: rows(raw.extras) };
                out.catalogs.push(catalog);
                put(catalog.packages);
                put(catalog.extras);
              }
              put(rows(screen.times));
            }
            if (screen.type === "competitor-check") {
              put(rows(screen.addons));
              put(rows(screen.ideas));
            }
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

/** Art name to draw for a dog walking art name. Unswapped names come back as they are. */
export function activeArtName(name: string): string {
  return active?.art[name] ?? name;
}

export function activeProofLabel(id: string): string | undefined {
  return active?.proofs.get(id);
}
