/**
 * Dog walking's own planning content (the reference kit). The shared screen
 * builders read it to build the code-built dog walking payload; any other kit
 * gets the same screens from the service template and its kit file.
 */
import type { ChipOption, ServiceCatalog } from "@/lib/launchpad/content/planning/catalog";
import { chips } from "@/lib/launchpad/content/planning/chips";

export const SERVICE_CATALOGS: readonly ServiceCatalog[] = [
  {
    serviceId: "dog-walking",
    packages: chips(["15-minute walk", "30-minute walk", "45-minute walk", "60-minute walk"]),
    extras: [
      ...chips(["Photo updates", "Treats"]),
      { id: "feeding", label: "Feeding" },
      { id: "solo-walk-one-dog", label: "Walk one dog only" },
      { id: "play-session", label: "Extra play time" },
    ],
  },
  {
    serviceId: "grooming",
    packages: chips(["Bath", "Nail trim", "Brush-out", "Full groom"]),
    jobPhrase: "a groom",
    extras: chips(["Nail polish", "Tooth brush", "Extra fluff dry", "Bow or bandana"]),
  },
  {
    serviceId: "dog-sitting",
    packages: chips(["Drop-in visit", "Half-day sitting", "Overnight stay"]),
    extras: chips(["Feeding", "Medication reminder", "Playtime photos"]),
  },
  {
    serviceId: "dog-training",
    packages: chips(["Basic manners session", "Puppy session", "Walk-and-train"]),
    extras: chips(["Homework card", "Progress notes", "Extra practice round"]),
  },
];

/** Row 17 N-T. One competitor check, written for dog walkers. */
export const COMPETITOR_ADDONS: readonly ChipOption[] = [
  ...chips([
    "Photo of the dog after every walk",
    "Short note of how the walk went + anything spotted",
  ]),
  { id: "solo-walk-one-dog-only", label: "Walk one dog only" },
  ...chips([
    "Weekend or after-school slots",
    "Meet and greet first for new customers",
    "Same person every visit",
    "Pickup and drop-off available",
  ]),
];

/** Row 17 do-differently ideas (AC17). "Something else" reveals an optional own-words field. */
export const DO_DIFFERENTLY: readonly ChipOption[] = chips([
  "Send photo updates after each job",
  "Offer weekend or after-school times",
  "Walk one dog at a time",
  "Include a short written update",
  "Offer a longer session",
  "Something else",
]);

/** TEST COPY: dog walking's add-on rules (a do-differently idea that repeats an extra the learner already picked). The screen reads them from the payload. */
export const COMPETITOR_IDEA_BLOCKS: readonly { addonId: string; ideaId: string }[] = [
  { addonId: "photo-of-the-dog-after-every-walk", ideaId: "send-photo-updates-after-each-job" },
  { addonId: "short-note-of-how-the-walk-went-anything-spotted", ideaId: "include-a-short-written-update" },
  { addonId: "solo-walk-one-dog-only", ideaId: "walk-one-dog-at-a-time" },
  { addonId: "weekend-or-after-school-slots", ideaId: "offer-weekend-or-after-school-times" },
];

/** The idea a new competitor answer starts on. */
export const COMPETITOR_DEFAULT_IDEA = "walk-one-dog-at-a-time";
