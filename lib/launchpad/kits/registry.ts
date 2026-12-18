import { LAUNCHPAD_SURFACE_COPY as REFERENCE_SURFACE } from "@/lib/launchpad/kits/own/dog-walking/surface-copy";
import { REFERENCE_KIT_LEGACY_ART } from "@/lib/launchpad/kits/own/dog-walking/art";

/**
 * TEST COPY (cursor/launchpad-payload-test-yard). The kit registry: the one
 * shared place that names kits. Shared code asks here for a venture id instead
 * of writing one in. The business-word check skips this file (it is the list
 * of businesses, so it has to say their names).
 */

/** The code-built kit the shared service template is lifted from. Its content lives in lib/launchpad/kits/own/dog-walking. */
export const REFERENCE_KIT_ID = "dog-walking";

/** The venture the live dashboard Launchpad opens. */
export const DASHBOARD_VENTURE_ID = "dog-walking";

/** The venture a test shortcut opens when ?venture= is not given. */
export const SHORTCUT_DEFAULT_VENTURE_ID = "dog-walking";

/** Ventures read from launchpad_venture_versions when the database flag is on. */
export const DB_VENTURE_IDS: readonly string[] = ["dog-walking", "lawn-mowing", "handmade-jewelry"];

/**
 * Logo icon ids. Learners' saved logos store these ids, so they never change.
 * Each kit's own icon set (iconSets/<ventureId> in its payload) picks from this list.
 */
export const LOGO_ICON_IDS = ["paw", "bone", "dog-face", "bead-strand", "knot", "heart-loop", "grass", "leaf", "flower", "pendant", "ring", "keyring"] as const;

/** Icon names saved by the first logo screen (before ids were fixed), mapped to today's ids. */
export const LEGACY_LOGO_ICONS: Readonly<Record<string, (typeof LOGO_ICON_IDS)[number]>> = {
  leash: "dog-face",
  bead: "bead-strand",
  heart: "heart-loop",
  braid: "knot",
};

/** Icons not drawn yet. They draw as a lettered placeholder. */
export const PLACEHOLDER_LOGO_ICON_IDS: readonly (typeof LOGO_ICON_IDS)[number][] = ["grass", "leaf", "flower", "pendant", "ring", "keyring"];

/** Art for a payload saved before kit art existed (every such payload is dog walking). */
export const LEGACY_PAYLOAD_ART: Readonly<Record<string, string>> = REFERENCE_KIT_LEGACY_ART;

/** Surface copy for a payload saved before kit art existed: its missing sections come from the reference kit. */
export const LEGACY_PAYLOAD_SURFACE = REFERENCE_SURFACE;

/** Surface copy when no payload is loaded at all (unit tests, the load-error screen). */
export const NO_PAYLOAD_SURFACE = REFERENCE_SURFACE;

/** A payload saved before kits carried their own art (every such payload is dog walking). */
export function isLegacyPayload(payload: { art?: unknown } | null | undefined): boolean {
  return !!payload && !payload.art;
}
