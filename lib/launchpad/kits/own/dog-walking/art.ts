/**
 * Dog walking's own art (the reference kit). Its payload carries this as
 * payload.art: business art role (or file key) to its file. Files live under
 * public/launchpad/kits/dog-walking.
 */
const DIR = "/launchpad/kits/dog-walking";
const STORAGE = "https://ugsvzfbviukmpclvsdct.supabase.co/storage/v1/object/public/launchpad-downloads/posters";

export const REFERENCE_KIT_ART: Readonly<Record<string, string>> = {
  motif: DIR + "/scribbles/paw.png",
  "motif-long": DIR + "/scribbles/bone.png",
  "motif-pack": DIR + "/scribbles/treats.png",
  mascot: DIR + "/scribbles/beagle.png",
  trail: DIR + "/scribbles/pawtrail.png",
  kit: DIR + "/scribbles/kit.png",
  "poster-draft": DIR + "/posters/draft-poster.png",
  "poster-a4": STORAGE + "/blank-poster-A4.pdf",
  "poster-letter": STORAGE + "/blank-poster-Letter.pdf",
  "tracker-example": DIR + "/order-tracker/filled-tracker-example.png",
  "tracker-a4": DIR + "/order-tracker/blank-tracker-A4.pdf",
  "tracker-letter": DIR + "/order-tracker/blank-tracker-Letter.pdf",
};

/** Payloads saved before kit art named dog art directly. They get this map. */
export const REFERENCE_KIT_LEGACY_ART: Readonly<Record<string, string>> = {
  ...REFERENCE_KIT_ART,
  paw: REFERENCE_KIT_ART.motif!,
  bone: REFERENCE_KIT_ART["motif-long"]!,
  treats: REFERENCE_KIT_ART["motif-pack"]!,
  beagle: REFERENCE_KIT_ART.mascot!,
  pawtrail: REFERENCE_KIT_ART.trail!,
};
