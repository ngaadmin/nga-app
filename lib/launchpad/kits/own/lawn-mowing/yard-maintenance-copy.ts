/**
 * TEST COPY (MLD-83, Camille's Yard Maintenance walkthrough, 19 Dec 2026).
 * Yard Maintenance (venture id lawn-mowing) build-time tweak: saved-answer ids
 * follow the labels, so options relabelled on 19 Dec keep the ids they had
 * before (for example fertilising-weed-control). Build tool only; the runtime
 * reads the committed kit file.
 */

/** New id (from the new label) -> id kept from before the 19 Dec tweaks. */
export const YARD_MAINTENANCE_STABLE_IDS: Readonly<Record<string, string>> = {
  "fertilizing-and-weed-control": "fertilising-weed-control",
  "hedging-and-pruning": "hedging-pruning",
  "give-each-yard-your-full-attention": "mow-one-lawn-at-a-time",
  "offer-longer-visits-for-bigger-yards": "offer-a-longer-session",
  "front-strip-mow-the-grass-strip-by-the-street": "nature-strip-verge-mow-front-strip-only",
  "extra-string-trimming-around-hard-to-reach-spots": "extra-whipper-snipping-around-hard-to-reach-spots",
  "string-trimming-around-trees-fences-posts-and-edges": "whipper-snipping-line-trimming-around-trees-fences-posts-and",
  "edging-string-trimming-package-both-together": "edging-whipper-snipping-package-both-together",
  "green-waste-bagging-or-stacking-extra-if-it-needs-to-be-take": "green-waste-bagging-or-stacking-extra-if-they-have-to-remove",
  "second-fertilizer-application-later-in-the-season": "second-fertiliser-application-later-in-the-season",
  "lawn-fertilizer-application-one-treatment": "lawn-fertiliser-application-one-treatment",
  "fertilizer-weed-control-combo-same-visit": "fertiliser-weed-control-combo-same-visit",
  "keep-the-yard-looking-cared-for-while-you-re-away": "keep-the-place-looking-lived-in-while-you-re-away",
};

const ID_KEYS = new Set(["id", "serviceId", "addonId", "ideaId", "proofId", "flyerExtraId", "channelId", "optionId"]);
const ID_LIST_KEYS = new Set(["serviceIds"]);

/**
 * The competitor add-on "Blow paths and driveway after mow" became "...after mowing".
 * Its new id would be blow-paths-and-driveway-after-mowing, which the Level 2 Lawn
 * mowing extra "Blow paths and driveway after mowing" already uses, so this one is
 * restored by position instead of by id value.
 */
const ADDON_SLOT = "l2-competitors.addons";
const ADDON_INDEX = 3;

/** Put the pre-tweak ids back on the kit slots (ids and id references only). */
export function keepYardMaintenanceIds<T>(value: T): T {
  const map = (id: unknown) => (typeof id === "string" ? (YARD_MAINTENANCE_STABLE_IDS[id] ?? id) : id);
  const walk = (node: unknown, key?: string): unknown => {
    if (Array.isArray(node)) {
      if (key && ID_LIST_KEYS.has(key)) return node.map(map);
      return node.map((item) => walk(item));
    }
    if (node && typeof node === "object") {
      return Object.fromEntries(
        Object.entries(node as Record<string, unknown>).map(([k, v]) => [k, ID_KEYS.has(k) && typeof v === "string" ? map(v) : walk(v, k)]),
      );
    }
    return node;
  };
  const out = walk(value) as T;
  const addons = (out as Record<string, unknown> | undefined)?.[ADDON_SLOT];
  if (Array.isArray(addons)) {
    const addon = addons[ADDON_INDEX] as Record<string, unknown> | undefined;
    if (addon && addon.id === "blow-paths-and-driveway-after-mowing" && addon.label === "Blow paths and driveway after mowing") {
      addon.id = "blow-paths-and-driveway-after-mow";
    }
  }
  return out;
}

/**
 * Yard Maintenance copy changes to shared service template text, carried in the
 * kit file (copyOverrides) so the shared runtime applies them without naming
 * this business. The Level 2 pricing example is shared template text
 * ("so you keep $14.70. If what you keep is too small"); Cath's 19 Dec rule says
 * "profit", so only the Yard Maintenance payload gets the profit wording.
 */
export const YARD_MAINTENANCE_COPY_OVERRIDES: readonly { path: string; from: string; to: string }[] = [
  {
    path: "floors[level=2]..copy.howTo",
    from: "so you keep $14.70. If what you keep is too small, try a higher price.",
    to: "so your profit is $14.70. If your profit is too small, try a higher price.",
  },
];
