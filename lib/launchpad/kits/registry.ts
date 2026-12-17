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
export const DB_VENTURE_IDS: readonly string[] = ["dog-walking", "lawn-mowing"];

/**
 * Logo icon ids. Learners' saved logos store these ids, so they never change.
 * Each kit's own icon set (iconSets/<ventureId> in its payload) picks from this list.
 */
export const LOGO_ICON_IDS = ["paw", "bone", "dog-face", "bead-strand", "knot", "heart-loop", "grass", "leaf", "flower"] as const;

/** Icons not drawn yet. They draw as a lettered placeholder. */
export const PLACEHOLDER_LOGO_ICON_IDS: readonly (typeof LOGO_ICON_IDS)[number][] = ["grass", "leaf", "flower"];

/** Art for a payload saved before kit art existed (every such payload is dog walking). */
export const LEGACY_PAYLOAD_ART: Readonly<Record<string, string>> = REFERENCE_KIT_LEGACY_ART;
