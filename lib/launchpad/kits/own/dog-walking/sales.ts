/** Dog walking's marketing hooks and proofs (the reference kit). */
import { REFERENCE_COPY as REF } from "@/lib/launchpad/kits/own/dog-walking/copy";

export const HOOKS = [
  { id: "too-busy", label: REF.sales_TooBusyToWalkYour },
  { id: REF.sales_MoreWalks, label: REF.sales_NeedMoreWalksForYour },
  { id: "while-out", label: REF.sales_WantYourDogExercisedWhile },
] as const;

export const PROOFS = [
  { id: REF.sales_PhotoWalk, label: REF.sales_ISendAPhotoAfter },
  { id: "same-person", label: "Same person every visit, so you always know who's coming" },
  { id: "routine", label: REF.sales_CarefulWithTheDogS },
  { id: "reliable", label: "Reliable on the day and time we agree" },
  { id: "meet-greet", label: REF.sales_HappyToDoAFirst },
  { id: "clear-price", label: "Clear price before I start, so no surprises" },
  { id: "local", label: REF.sales_LocalAndAvailableForRegular },
] as const;
