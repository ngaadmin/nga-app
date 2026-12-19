/** Dog walking's Agree the job sections and prompt (the reference kit). */
import type { AgreeSection } from "@/lib/launchpad/content/getting-ready/copy";
import { REFERENCE_COPY as REF } from "@/lib/launchpad/kits/own/dog-walking/copy";

export const AGREE_PROMPT = REF.ready_WhatWillYouAgreeWith;

/** Five sequential sections. Examples are display text, not inputs. */
export const AGREE_ITEMS: readonly AgreeSection[] = [
  {
    id: "collect_info",
    title: REF.ready_WhatInformationYouLlCollect,
    lead: REF.ready_WhatYouNeedToLook,
    bullets: ["name,", "address,", "emergency contact,", "pickup and drop-off times,", REF.ready_TheDogSAllergiesOr, "and what a usual job looks like."],
  },
  {
    id: "confirm_dog",
    title: REF.ready_WhatYouLlConfirmAbout,
    lead: REF.ready_AskTheOwnerIfThe,
    bullets: [REF.ready_IsOkayWithOtherDogs, "is okay with other people", "knows commands, if so, which ones"],
    moreLead: "Suggested additional questions:",
    moreBullets: [REF.ready_IsThereAnythingTheDog, "Is there anything else we need to know?"],
  },
  {
    id: "when_where",
    title: "When and where",
    lead: "The practical details:",
    bullets: ["which days,", "what time of day,", REF.ready_WhetherYouLlPickUp, "and where the job will happen."],
  },
  {
    id: "cost_payment",
    title: "Cost and payment",
    lead: "What the job costs and how you will be paid:",
    bullets: ["cash on the day,", "a bank transfer,", "or an app."],
  },
  {
    id: "plans_change",
    title: "What happens if plans change",
    lead: "What you will do if something comes up:",
    bullets: [REF.ready_IfTheOwnerIsRunning, "you cannot make it,", "the weather is too bad,", REF.ready_TheDogSeemsUnwell, REF.ready_OrYouNeedToCut],
  },
];

