import type { LaunchpadReadableSchemaVersion } from "@/lib/launchpad/content/schema-version";
import type { LogoIconId, LogoShapeId, NameColorId, NameFontId } from "@/lib/launchpad/content/identity";
import type { LaunchpadLevelUpContent } from "@/lib/launchpad/content/level-up/model";
import type { LaunchpadSurfaceCopy } from "@/lib/launchpad/content/surface-copy";

/**
 * Launchpad venture content. One payload per venture, stored as one row in
 * launchpad_venture_versions (same versioned publish as Academy lessons).
 *
 *   venture
 *     floors (one per level; the gold milestone is on the wall)
 *       silver plaques (1 or more per floor)
 *         bronze milestones (1 or more per plaque; one door each)
 *           tasks (1 or more per bronze)
 *             task screens (typed templates with text slots)
 *
 * Progress is keyed by task id, so a task id must never move to another bronze.
 */

/** Floor screen templates. Every floor renders through the template for its type. */
export const LAUNCHPAD_FLOOR_TYPES = ["corridor"] as const;
export type LaunchpadFloorType = (typeof LAUNCHPAD_FLOOR_TYPES)[number];

/** Task screen templates, keyed by `type`, like Academy's screen types. */
export const LAUNCHPAD_TASK_SCREEN_TYPES = [
  "placeholder",
  "text",
  "checklist",
  "logo-picker",
  "name-picker",
  "context",
  "choice-capture",
  "rank-order",
  "short-text",
  "goal-loop",
  "know-your-cost",
  "set-price",
  "jobs-to-cover",
  "offer-loop",
  "product-vision",
  "product-sell-upgrade",
  "customer-check",
  "competitor-check",
  "funding-start",
  "getting-ready",
  "sales",
  "delivery",
  "product-sales",
  "picture",
  "level-up",
] as const;
export type LaunchpadTaskScreenType = (typeof LAUNCHPAD_TASK_SCREEN_TYPES)[number];

export const LAUNCHPAD_PLACEHOLDER_BLOCK_KINDS = ["text", "illustration", "interactive"] as const;
export type LaunchpadPlaceholderBlockKind = (typeof LAUNCHPAD_PLACEHOLDER_BLOCK_KINDS)[number];

type TaskScreenBase = {
  id: string;
  /** Screen heading. Blank uses the task title. */
  heading?: string;
  context?: string;
  guidance?: string;
};

/** Labelled grey blocks while workbook content is TBC. */
export type LaunchpadPlaceholderScreen = TaskScreenBase & {
  type: "placeholder";
  blocks: readonly { kind: LaunchpadPlaceholderBlockKind; label: string }[];
};

/** A paragraph of copy, with an optional small note under it. */
export type LaunchpadTextScreen = TaskScreenBase & {
  type: "text";
  body: string;
  note?: string;
};

/** A short intro line and a list of items. */
export type LaunchpadChecklistScreen = TaskScreenBase & {
  type: "checklist";
  intro?: string;
  items: readonly string[];
};

/** One labelled choice in a picker. */
export type LaunchpadPickerOption<Id extends string = string> = {
  id: Id;
  label: string;
  /** choice fields with `prefills`: the text this option drops into that field (row 8 "skill | success line"). */
  prefill?: string;
  /** choice: shown but not selectable. */
  disabled?: boolean;
};

/** Picker screens save into the learner's answer for `answerKey` (see lib/launchpad/content/identity.ts). */
type PickerBase = TaskScreenBase & {
  answerKey: string;
  /** One line above the choices, e.g. "Pick a shape for your sticker." */
  prompt: string;
};

export const LOGO_PICKER_STEPS = ["shape", "color", "icon"] as const;
export const NAME_PICKER_STEPS = ["name", "font", "nameColor"] as const;

/**
 * Logo builder step (bronze "Design your logo"): a live logo preview at the
 * top, then the choices for this step. Shape, then color, then icon.
 */
export type LaunchpadLogoPickerScreen = PickerBase & { type: "logo-picker" } & (
    | { step: "shape"; options: readonly LaunchpadPickerOption<LogoShapeId>[] }
    | { step: "color"; options: readonly (LaunchpadPickerOption & { hex: string })[] }
    | {
        step: "icon";
        /** Icon choices per business, keyed by venture id. */
        iconSets: Readonly<Record<string, readonly LaunchpadPickerOption<LogoIconId>[]>>;
        /** Venture whose set is used when the venture has none of its own. */
        fallbackVentureId: string;
      }
  );

/**
 * Business name step (bronze "Name your business"): a live preview of the
 * logo with the name, then the name box, the font, or the name color.
 */
export type LaunchpadNamePickerScreen = PickerBase & { type: "name-picker" } & (
    | { step: "name"; inputLabel: string; placeholderText?: string; maxLength: number }
    | { step: "font"; options: readonly LaunchpadPickerOption<NameFontId>[] }
    | { step: "nameColor"; options: readonly LaunchpadPickerOption<NameColorId>[] }
  );

/**
 * Context/guidance screen (payload v2): the "why it matters" line and the
 * how-to line, shown on their own page before the interaction (Notes tab:
 * context/guidance vs interaction split).
 */
export type LaunchpadContextScreen = TaskScreenBase & {
  type: "context";
  context: string;
  guidance?: string;
};

/** Capture screens save one answer (lib/launchpad/content/answers.ts) under `answerKey`. */
type CaptureBase = TaskScreenBase & {
  answerKey: string;
  /**
   * Optional "why it matters" line shown at the top of the screen, above the
   * guidance and the question, so a bronze opens on one screen (load D21).
   * When set, `guidance` shows under it on the accent panel, not under the prompt.
   */
  context?: string;
  /** The question line above the interaction. */
  prompt: string;
  /** Optional how-to line under the prompt. */
  guidance?: string;
  /** Workbook (handbook) section this answer shows under, e.g. "My why" (Final column Z). */
  handbookLabel?: string;
};

/**
 * Multiple-choice capture: no wrong answers, selected state only (no ticks).
 * Saves a "selection" answer: `selected` option ids.
 */
export type LaunchpadChoiceCaptureScreen = CaptureBase & {
  type: "choice-capture";
  mode: "single" | "multi";
  options: readonly LaunchpadPickerOption[];
  /** Lead-in when the pick shows as a sentence in a summary, e.g. "My top reason to be my own boss". */
  summaryLabel?: string;
};

/**
 * Rank-order capture with a per-item "not applicable" toggle. Saves a
 * "ranking" answer: `order` (all ids, most important first) plus
 * `notApplicable` ids, which are struck out and left off summaries.
 */
export type LaunchpadRankOrderScreen = CaptureBase & {
  type: "rank-order";
  items: readonly LaunchpadPickerOption[];
  notApplicableLabel: string;
  /** Heading of the zone under the line. */
  belowTitle: string;
  /** Hint shown while that zone is empty. */
  belowHint: string;
};

/** Input kinds for a short-text field. */
export const LAUNCHPAD_FIELD_INPUTS = ["text", "integer", "currency", "choice"] as const;
export type LaunchpadFieldInput = (typeof LAUNCHPAD_FIELD_INPUTS)[number];

/** One blank in a short-text sentence, or an extra field under it. */
export type LaunchpadTextField = {
  /** Field name inside the answer's `values`, camelCase. */
  name: string;
  input: LaunchpadFieldInput;
  /** Accessible label, e.g. "Amount". */
  label: string;
  /** Square-bracket hint shown in the blank, e.g. "a time, day or type of service". */
  hint?: string;
  /** text: most characters. */
  maxLength?: number;
  /** integer: inclusive bounds. */
  min?: number;
  max?: number;
  /** choice: the options (a dropdown). */
  options?: readonly LaunchpadPickerOption[];
  optional?: boolean;
  /** choice: the option id picked before the learner touches it (weeks); no empty "Choose" row. */
  defaultValue?: string;
  /**
   * choice: the text field this pick fills with the option's `prefill`. A new
   * pick swaps the text only while the learner has not typed their own.
   */
  prefills?: string;
  /** text: a two-line box in the sentence (long success lines). */
  multiline?: boolean;
};

/** A short-text sentence: fixed text, blanks, and carried-in values. */
export type LaunchpadSentencePart =
  | { kind: "text"; text: string }
  | { kind: "field"; field: string }
  /** A value carried from an earlier answer (a selection's chosen option label). */
  | { kind: "carried"; answerKey: string; label: string };

/**
 * Short text box. `goal` mode: one inline sentence (number, currency,
 * timeframe). `paragraph` mode: fill-in-the-blank paragraph, text blanks as
 * boxes. Saves a "fields" answer: `values` by field name.
 */
export type LaunchpadShortTextScreen = Omit<CaptureBase, "prompt"> & {
  type: "short-text";
  /** Line above the sentence, e.g. "Your paragraph". Goal sentences need none. */
  prompt?: string;
  mode: "goal" | "paragraph";
  parts: readonly LaunchpadSentencePart[];
  fields: readonly LaunchpadTextField[];
  /** Field names shown as labelled inputs under the sentence (not in it). */
  extraFields?: readonly string[];
  /** The learner may mark the whole screen "not applicable". */
  notApplicableLabel?: string;
  /** Every field may be left blank (e.g. "Add another goal"). */
  optional?: boolean;
};

/** One goal in a goal loop: its page, and the ranked reason that drives it. */
export type LaunchpadGoalLoopGoal = {
  /** The ranking item that orders this goal; absent for the optional extra goal. */
  rankItemId?: string;
  /** "ranked": in ranking order; "after-ranked": after all ranked goals; "last": the optional final goal. */
  position: "ranked" | "after-ranked" | "last";
  title: string;
  screen: LaunchpadShortTextScreen | LaunchpadChoiceCaptureScreen;
};

/**
 * Goal loop: one goal page per ranked reason, in the learner's ranking order
 * (`orderFrom` ranking answer). Reasons marked not applicable are skipped,
 * as are `skipRankItemIds`.
 */
export type LaunchpadGoalLoopScreen = TaskScreenBase & {
  type: "goal-loop";
  /** Why the goals matter; shown above the first goal (step 1), not on a page of its own. */
  context?: string;
  /** How-to line, shown with the context above the first goal. */
  guidance?: string;
  /** Workbook (handbook) section the goal sentences show under ("My goals", Final column Z). */
  handbookLabel?: string;
  orderFrom: string;
  skipRankItemIds: readonly string[];
  goals: readonly LaunchpadGoalLoopGoal[];
};

/** One preset cost row. `serviceIds` ties starter gear or restock to offer picks. */
export type LaunchpadCostItem = {
  id: string;
  label: string;
  /** Start-up: whole dollars. Ongoing restock: dollars, cents allowed. */
  amount: number;
  /** Offer option ids this row belongs to. Marketing rows omit this. */
  serviceIds?: readonly string[];
  /**
   * TEST COPY. Optional gear (the customer may already have one). It starts at
   * $0 so it is left out of the starting total; the label shows the price.
   */
  optional?: boolean;
};

/** Restock presets for one service the learner can offer. */
export type LaunchpadCostServicePreset = {
  serviceId: string;
  items: readonly LaunchpadCostItem[];
};

/**
 * Know your cost (Pricing). One task screen that runs the costs hub, the
 * start-up list, the per-service restock sheets, an optional totals check,
 * and the workbook page. The learner's lines live in a "costs" answer.
 */
export type LaunchpadKnowYourCostScreen = TaskScreenBase & {
  type: "know-your-cost";
  answerKey: string;
  /** Selection answer of the services chosen earlier (the offer picks). */
  servicesFrom: string;
  /** Slim totals screen. Set false to skip it; the hub Continue goes to the workbook. */
  showTotals: boolean;
  /** Why this catalog is provisional. Not shown on screen. */
  sourceNote: string;
  copy: {
    hubIntro: string;
    startupCard: string;
    ongoingCard: string;
    startupIntro: string;
    marketingLabel: string;
    starterLabel: string;
    starterNote: string;
    ongoingIntro: string;
    /** The service name is the screen title, so this line does not say "one {service} job". */
    serviceIntro: string;
    totalsIntro: string;
    grandNote: string;
    workbookHint: string;
    hubWait: string;
  };
  marketing: readonly LaunchpadCostItem[];
  starterGear: readonly LaunchpadCostItem[];
  ongoing: readonly LaunchpadCostServicePreset[];
};

/**
 * Set the price (Pricing). One card per offered service. Keep is price minus
 * cost per job. No charity share is stored or shown on the breakdown.
 */
export type LaunchpadSetPriceScreen = TaskScreenBase & {
  type: "set-price";
  answerKey: string;
  /** Costs answer (per-service job total). */
  costsFrom: string;
  /** Offer picks. One card per chosen service. */
  servicesFrom: string;
  copy: {
    context: string;
    guidance: string;
    /** Third paragraph on the voice-over intro. */
    later?: string;
    /** Worked example kept under the price fields. */
    howTo?: string;
    /** Shown once, on the first voice-over in the kit. */
    credit?: string;
    eyebrow?: string;
    othersMissing: string;
    keepLabel: string;
    /** Shown after keepLabel until a price is saved. No dash. */
    keepEmpty: string;
    costLabel: string;
    lowKeep: string;
    emptyServices: string;
  };
  /** Narration for the intro step only. */
  audio?: { src: string; durationMs: number };
};

/** One jobs-per-week choice on the single-service path (1 through 7). */
export type LaunchpadJobsWeekOption = {
  id: string;
  jobs: number;
  label: string;
};

/**
 * Work out how many jobs cover start-up. One priced service: jobs, then a
 * week pick. Two or more: a typical week and weekly keep.
 */
export type LaunchpadJobsCoverScreen = TaskScreenBase & {
  type: "jobs-to-cover";
  answerKey: string;
  costsFrom: string;
  /** Price answer (kept per job, per service). */
  priceFrom: string;
  weekOptions: readonly LaunchpadJobsWeekOption[];
  copy: {
    context: string;
    guidance: string;
    /** Lead shown above the week picker. */
    weekIntro?: string;
    /** Small label above the story, such as Pricing. */
    eyebrow?: string;
    singlePrompt: string;
    multiPrompt: string;
    covered: string;
    needPrice: string;
    weeklyLabel: string;
    startupLabel: string;
    weeksLabel: string;
    /** Shown in place of a week count when no jobs are set yet. */
    weeksEmpty?: string;
  };
  /** Narration for the opening text step only. */
  audio?: { src: string; durationMs: number };
  /** Narration for the week-picker intro. Left unset until that clip is added. */
  weekAudio?: { src: string; durationMs: number };
};

export type LaunchpadChip = { id: string; label: string };

export type LaunchpadServiceCatalog = {
  serviceId: string;
  packages: readonly LaunchpadChip[];
  extras: readonly LaunchpadChip[];
  /** TEST COPY: how the order sheet names one job of this service ("a groom"). Default: "a <first package>". */
  jobPhrase?: string;
};

/** Row 15: one page per offered service, then one When page. */
export type LaunchpadOfferLoopScreen = TaskScreenBase & {
  type: "offer-loop";
  answerKey: string;
  servicesFrom: string;
  times: readonly LaunchpadChip[];
  catalogs: readonly LaunchpadServiceCatalog[];
  copy: {
    serviceIntro: string;
    whenTitle: string;
    whenIntro: string;
    whenNote: string;
    /** "I am available {when}." */
    whenSummary: string;
    packagesHeading: string;
    extrasHeading: string;
    packagesHint: string;
    extrasHint: string;
    addPackage: string;
    addExtra: string;
    addTime: string;
  };
};

/** Product Level 2 Screen A: Picture your products (100% content-led). */
export type LaunchpadProductVisionScreen = TaskScreenBase & {
  type: "product-vision";
  answerKey: string;
  servicesFrom: string;
  heading: string;
  prompt: string;
  context: string;
  guidance: string;
  placeholders: Readonly<Record<string, string>>;
  fallbackPlaceholder: string;
  nextLabel: string;
  ctaLabel: string;
  completionFeedback: string;
  workbookTitle: string;
  pageIndicator: string;
};

/** Product Level 2 Screen B: How you will sell and stand out (100% content-led). */
export type LaunchpadProductSellUpgradeScreen = TaskScreenBase & {
  type: "product-sell-upgrade";
  answerKey: string;
  servicesFrom: string;
  heading: string;
  prompt: string;
  guidance: string;
  formatsHeading: string;
  formatsHint: string;
  formats: readonly LaunchpadChip[];
  addFormatLabel: string;
  addFormatPlaceholder: string;
  upgradesHeading: string;
  upgradesHint: string;
  upgrades: readonly LaunchpadChip[];
  addUpgradeLabel: string;
  addUpgradePlaceholder: string;
  ctaLabel: string;
  completionFeedback: string;
  workbookHeading: string;
};

/** Row 16: number, yes/no, and interest chips, then the times table. */
export type LaunchpadCustomerScreen = TaskScreenBase & {
  type: "customer-check";
  answerKey: string;
  offerFrom: string;
  servicesFrom: string;
  times: readonly LaunchpadChip[];
  /** Shown in the sentence. {product} has no defined lookup. */
  productPhrase: string;
  title: string;
  /** "From what you offer". */
  sectionHeading: string;
  /** Tokens: {number}, {product}, {yesNo}. */
  sentence: string;
  yesLabel: string;
  noLabel: string;
  timesTitle: string;
  timesHint: string;
  addTime: string;
  /** Product kits hide the service-only availability step and pull interest chips from Level 1 categories. */
  hideTimes?: boolean;
  copy: { intro: string; addInterest: string };
};

/** Row 17: one competitor check, then add-ons and one different idea. */
export type LaunchpadCompetitorScreen = TaskScreenBase & {
  type: "competitor-check";
  answerKey: string;
  offerFrom: string;
  servicesFrom: string;
  addons: readonly LaunchpadChip[];
  ideas: readonly LaunchpadChip[];
  /** TEST COPY: picking an add-on hides the idea that repeats it. Each kit declares its own; empty is fine. */
  ideaBlocks?: readonly { addonId: string; ideaId: string }[];
  /** TEST COPY: the idea a new answer starts on (default: the first idea). */
  defaultIdea?: string;
  copy: {
    pricesIntro: string;
    extrasIntro: string;
    addJob: string;
    addExtra: string;
    ideaTitle: string;
    ideaHint: string;
    elseHint: string;
  };
};

/** Rows 28-33. One step per door. Copy lives on the screen, not in the component. */
export type GettingReadyStep = "find" | "agree" | "deliver" | "wrap-job" | "practice" | "polish";

export type ReadyOption = { id: string; label: string; sentence?: string };

export type ReadyAgreeSection = {
  id: "collect_info" | "confirm_dog" | "when_where" | "cost_payment" | "plans_change";
  title: string;
  lead: string;
  bullets: readonly string[];
  moreLead?: string;
  moreBullets?: readonly string[];
};

export type ReadyAgreePage = {
  sectionIds: readonly ReadyAgreeSection["id"][];
  question?: string;
  showNote?: boolean;
};

export type LaunchpadGettingReadyScreen = TaskScreenBase & {
  type: "getting-ready";
  step: GettingReadyStep;
  answerKey: string;
  title: string;
  question?: string;
  hint?: string;
  readLabel?: string;
  note?: string;
  noteStrong?: string;
  alsoLabel?: string;
  channels?: readonly ReadyOption[];
  agreeSections?: readonly ReadyAgreeSection[];
  agreePages?: readonly ReadyAgreePage[];
  deliverBlocks?: readonly { heading: string; lead: string; slot: "before" | "after" }[];
  beforeOptions?: readonly ReadyOption[];
  afterOptions?: readonly ReadyOption[];
  payment?: { heading: string; lead?: string; options: readonly ReadyOption[] };
  feedback?: { heading: string; lead: string; options: readonly ReadyOption[] };
  /** Tokens {payment} and {feedback}. */
  summaryBoth?: string;
  summaryPayment?: string;
  summaryFeedback?: string;
  practiceWho?: readonly ReadyOption[];
  practiceWhen?: readonly ReadyOption[];
  practiceWhoLead?: string;
  practiceServiceLead?: string;
  practiceWhenLead?: string;
  practicePlayback?: string;
  polishQuestions?: readonly { id: string; prompt: string; topic: string }[];
  /** Lead above the topics the learner marked as good. */
  polishHappyLead?: string;
  polishResults?: readonly ReadyOption[];
  polishSuggestion?: string;
  eyebrow?: string;
};

export type SalesStep = "channels" | "materials" | "targets" | "order";

export type OrderSystemCopy = {
  question: string;
  context: string;
  guidance: string;
  trackerLead: string;
  emptyLabel: string;
  trackerOptions: readonly { id: string; label: string; workbook: string }[];
  playbackTitle: string;
  templateBefore: string;
  templateStrong: string;
  templateAfter: string;
  /** On-screen You form. The workbook keeps templateBefore and repeatLine. */
  templateScreen: string;
  repeatScreen: string;
  repeatLine: string;
  reminderLead: string;
  reminderDefault: string;
  reminderOptions: readonly { id: string; label: string }[];
  checkLine: string;
  /** On-screen You form. The workbook keeps checkLine. */
  checkScreen: string;
  workbookTitle: string;
  trackerBefore: string;
  trackerAfter: string;
  reminderBefore: string;
  reminderAfter: string;
  checkBefore: string;
  checkPick: string;
  checkAfter: string;
};

export type SalesOption = { id: string; label: string; sentence?: string };

export type SalesWhereGroup = {
  channelId: string;
  heading: string;
  label: string;
  allowOwn?: boolean;
  options: readonly SalesOption[];
};

export type SalesPieceField = {
  id: string;
  channelId: string;
  label: string;
  optional?: boolean;
  options: readonly SalesOption[];
};

/** One narrated picture, or the split step that follows them. */
export type LaunchpadPicturePage =
  | {
      id: string;
      image: string;
      alt: string;
      body: string;
      /** Footer credit, above Continue. Not part of the story paragraph. */
      credit?: string;
      /** Narration clip. Same shape as an Academy story beat. Omit when there is no file yet. */
      audio?: { src: string; durationMs: number };
      split?: false;
    }
  | {
      id: string;
      split: true;
      context: string;
      guidance: string;
      ask: string;
      madeAsk: string;
      madeLabel: string;
      madeHelp: string;
      madeDefault: string;
    };

/**
 * Level 7 Level Up. One bronze step. Statements and screen copy live on
 * `content`. The three doors of a silver share one content object.
 */
export type LaunchpadLevelUpScreen = TaskScreenBase & {
  type: "level-up";
  step: "reflect" | "improve" | "grow";
  title: string;
  answerKey: string;
  content: LaunchpadLevelUpContent;
};

/** A read-through on the shared lesson page: one picture and one paragraph per step. */
export type LaunchpadPictureScreen = TaskScreenBase & {
  type: "picture";
  title: string;
  /** Show the shared mute control. Each page's audio file stays optional. */
  voice?: boolean;
  pages: readonly LaunchpadPicturePage[];
};

export type DeliveryOption = { id: string; label: string };

export type DeliveryStep = "ready" | "wrap" | "record";

/** Rows 38-40. One door, three sections. Copy and options live on the screen. */
export type LaunchpadDeliveryScreen = TaskScreenBase & {
  type: "delivery";
  step: DeliveryStep;
  answerKey: string;
  title: string;
  question: string;
  /** Earlier answers this door replays. Not stored again. Absent on product kits where l3-s1-b3 is excluded. */
  deliverFrom?: string;
  wrapFrom: string;
  costsFrom: string;
  priceFrom: string;
  servicesFrom: string;
  joinWord: string;
  doodles: readonly [string, string, string];
  playbackTitle: string;
  ready?: {
    emptyLabel: string;
    remindBefore: string;
    remindAfter: string;
    aboutBefore: string;
    aboutAfter: string;
    aboutOptions: readonly DeliveryOption[];
    travelBefore: string;
    travelAfter: string;
    travelOptions: readonly DeliveryOption[];
    hideLeave?: boolean;
    leaveBefore: string;
    leaveAfter: string;
    leaveOptions: readonly DeliveryOption[];
    packBefore: string;
    packAfter: string;
    packOptions: readonly DeliveryOption[];
    packTitle: string;
    packSep: string;
    packEmpty: string;
    note: string;
  };
  wrap?: {
    emptyLabel: string;
    hideProof?: boolean;
    proofBefore: string;
    proofAfter: string;
    paymentBefore: string;
    paymentAfter: string;
    askPayBefore: string;
    askPayAfter: string;
    askPayOptions: readonly DeliveryOption[];
      feedbackBefore: string;
      feedbackAfter: string;
      /** Complete sentence for each saved feedback method. Replaces the shared "by" prefix. */
      feedbackLines: readonly { id: string; sentence: string }[];
      askBefore: string;
    askAfter: string;
    askOptions: readonly DeliveryOption[];
    /** Absent when that sentence is not on this screen. */
    trackerLine?: string;
    whenBefore: string;
    whenAfter: string;
    whenOptions: readonly DeliveryOption[];
    /** Absent when that sentence is not on this screen. */
    note?: string;
  };
  record?: {
    emptyLabel: string;
    serviceBefore: string;
    serviceAfter: string;
    priceBefore: string;
    priceAfter: string;
    paidBefore: string;
    paidPrefix: string;
    paidAfter: string;
    paidHint: string;
    paidMax: number;
    costBefore: string;
    costAfter: string;
    keptBefore: string;
    keptAfter: string;
    lowKeep: string;
    /** Absent when that sentence is not on this screen. */
    trackerLine?: string;
    addJob: string;
    note: string;
    serviceSuffix: string;
    paidLead: string;
    costLead: string;
    keptLead: string;
    lineAfter: string;
  };
};

/** Rows 35-37. One step per door. Copy and options live on the screen. */
export type LaunchpadSalesScreen = TaskScreenBase & {
  type: "sales";
  step: SalesStep;
  answerKey: string;
  title: string;
  question?: string;
  hint?: string;
  wherePrompt?: string;
  permission?: string;
  channels?: readonly SalesOption[];
  whereGroups?: readonly SalesWhereGroup[];
  wherePages?: readonly (readonly string[])[];
  serviceLabels?: { main: string; second: string };
  hooks?: readonly SalesOption[];
  proofs?: readonly SalesOption[];
  /** Near-identical proof and flyer-extra ids. The screen disables the partner. */
  proofFlyerPairs?: readonly { proofId: string; flyerExtraId: string }[];
  pieceFields?: readonly SalesPieceField[];
  /** Set up your order system. Present when step is "order". */
  order?: OrderSystemCopy;
};

/** Row 26. Own cash confirms. Borrow sets a payback plan. No lender. */
export type LaunchpadFundingScreen = TaskScreenBase & {
  type: "funding-start";
  answerKey: string;
  costsFrom: string;
  copy: {
    context: string;
    guidance: string;
    prompt: string;
    /** Title on the voice-over intro. The choice screen keeps header. */
    introTitle: string;
    /** Interaction title. The bronze door keeps its own name. */
    header: string;
    ownCash: string;
    borrow: string;
    /** Third funding choice. Opens the split step. */
    combination: string;
    /** Shown beside the borrow choice and before the footnote. */
    asterisk: string;
    /** Footnote for the borrow option. The asterisk is a separate field. */
    borrowFootnote: string;
    ownMoney: string;
    borrowed: string;
    /** "Covered: $" then the amount, then coveredOf, then the start-up total. */
    coveredBefore: string;
    coveredOf: string;
    /** Shown when the two amounts add up to more than the start-up total. */
    overWarning: string;
    dollar: string;
    ownCashConfirm: string;
    paybackTitle: string;
    fixedMode: string;
    fixedHelp: string;
    weeklyMode: string;
    weeklyHelp: string;
    fixedShow: string;
    weeklyShow: string;
    disclaimer: string;
    missing: string;
    missingAction: string;
  };
  /** Narration for the intro step only. */
  audio?: { src: string; durationMs: number };
};


export type ProductSalesStep =
  | "checklist-pick"
  | "pitch-builder"
  | "pitch-playback"
  | "send-off-checkin"
  | "feedback-notes"
  | "sales-log"
  | "stock-take"
  | "cash-check"
  | "profit-summary";

export type ProductSalesOption = { id: string; label: string };

/** Level 5 Separate Product Branch screens (Screens 1–9A). Copy lives on the payload. */
/** Workbook copy for the product-business Level 5 workbook pages (payload-driven). */
export type ProductSalesWorkbookCopy = {
  title: string;
  heading?: string;
  definition?: string;
  emptyFallback?: string;
  sections?: readonly { id: string; heading: string; emptyFallback: string }[];
  checkIns?: readonly { id: string; label: string; line: string }[];
  recapLabel?: string;
  recapFrom?: string;
  columns?: { product: string; sold: string; total: string; cash: string; digital: string };
  totalLabel?: string;
  fields?: { collected: string; logged: string };
  /** My sales summary: the four summary lines. */
  summaryFields?: { cashSales: string; digitalSales: string; cashFloat: string; totalRevenue: string };
  summaryEmptyFallback?: string;
  matchText?: string;
  /** Mismatch status with {{diff}} replaced by the dollar difference. */
  offTemplate?: string;
  stockColumns?: { product: string; started: string; sold: string; left: string };
  profitLabels?: { sales: string; supplyCosts: string; profit: string };
  totalProfitLabel?: string;
  footer?: string;
};

export type LaunchpadProductSalesScreen = TaskScreenBase & {
  type: "product-sales";
  step: ProductSalesStep;
  answerKey: string;
  title: string;
  question?: string;
  lead?: string;
  note?: string;
  handbookLabel?: string;
  mode?: "single" | "multi";
  perPage?: number;
  options?: readonly ProductSalesOption[];
  pitchPlayback?: {
    pitchFrom: string;
    deliveryText: string;
    emptyFallback: string;
  };
  pitch?: {
    before1: string;
    after1: string;
    after2: string;
    after3: string;
    defaultProduct: string;
    emptyLabel: string;
    blank2Label: string;
    blank3Label: string;
    blank4Label: string;
    blank2Options: readonly ProductSalesOption[];
    blank3Options: readonly ProductSalesOption[];
    blank4Options: readonly ProductSalesOption[];
  };
  sendOff?: {
    title: string;
    lead: string;
    helper: string;
    buttonLabel: string;
  };
  checkIn?: {
    title: string;
    prompt: string;
    options: readonly ProductSalesOption[];
  };
  feedbackFields?: readonly { id: string; label: string; placeholder: string }[];
  salesLog?: {
    productLabel: string;
    productPlaceholder: string;
    qtyLabel: string;
    qtyPlaceholder: string;
    paidLabel: string;
    paidPrefix: string;
    paidPlaceholder: string;
    paymentMethodLabel: string;
    paymentOptions: readonly ProductSalesOption[];
    /** Level 1 answer key whose picked products pre-fill the starter tabs. */
    productsFrom?: string;
    cashLabel: string;
    digitalLabel: string;
    sliderLabel: string;
    addAnotherLabel: string;
    rowLabel: string;
    removeLabel: string;
    totalLabel: string;
  };
  stockTake?: {
    productLabel: string;
    productPlaceholder: string;
    startedLabel: string;
    leftOverLabel: string;
    soldLabel: string;
    addAnotherLabel: string;
    rowLabel: string;
    removeLabel: string;
    section2Prompt: string;
    section2Lead: string;
    topSellerLabel: string;
    topSellerPlaceholder: string;
    restockLabel: string;
    restockPlaceholder: string;
    costsFrom?: string;
    servicesFrom?: string;
    addSupplyLabel?: string;
    addSupplyPlaceholder?: string;
    addSupplyButtonLabel?: string;
    /** Log your sales answer key that supplies each product's Sold count. */
    salesLogFrom?: string;
    soldFromLogHint?: string;
    startedBelowSoldHint?: string;
    /** Section 2 top seller dropdown placeholder option. */
    topSellerSelectPlaceholder?: string;
    /** Section 2 categorized supplies toggle, shown when an unknown product was logged or added. */
    supplyPickerLabel?: string;
    /** Same toggle label with {count} replaced by the number of picked supplies. */
    supplyPickerSelectedLabel?: string;
    supplyPickerCloseLabel?: string;
    supplyPickerContinueLabel?: string;
    supplyCategories?: readonly { label: string; supplies: readonly string[] }[];
    otherSupplyCategoryLabel?: string;
  };
  cashCheck?: {
    salesLogFrom: string;
    startingChangeLabel?: string;
    cashInJarLabel?: string;
    cashEarnedLabel?: string;
    digitalPaymentsLabel?: string;
    digitalPaymentsHint?: string;
    totalCollectedLabel?: string;
    loggedSalesLabel?: string;
    matchExactText?: string;
    matchOffBefore?: string;
    matchOffAfter?: string;
    currencyPrefix: string;
    amountPlaceholder: string;
    notesTotalLabel?: string;
    notesTotalHint?: string;
    matchQuestion?: string;
    matchOptions?: readonly ProductSalesOption[];
    /** Simplified two-figure summary (Cath, 19 Dec 2026). */
    moneyHaveLabel?: string;
    salesLoggedLabel?: string;
    matchOkText?: string;
    /** Directional mismatch copy with {amount} replaced by the difference. */
    /** Directional mismatch copy, split around the dollar difference. */
    offMoreBefore?: string;
    offMoreAfter?: string;
    offLessBefore?: string;
    offLessAfter?: string;
    editSalesLogLabel?: string;
    /** Summary of sales results (Cath, 19 Dec 2026). */
    cashSalesLabel?: string;
    digitalSalesLabel?: string;
    fromSalesLogTag?: string;
    cashSalesNote?: string;
    digitalSalesNote?: string;
    cashFloatLabel?: string;
    cashFloatNote?: string;
    totalRevenueLabel?: string;
    revenueNote?: string;
  };
  profitSummary?: {
    salesLogFrom: string;
    costsFrom: string;
    servicesFrom: string;
    salesLabel: string;
    supplyCostsLabel: string;
    profitLabel: string;
    totalProfitLabel: string;
    estimatedTag: string;
    emptyFallback: string;
    workbookTitle: string;
  };
  /** Workbook page copy for this screen's product Level 5 workbook page. */
  workbook?: ProductSalesWorkbookCopy;
};

export type LaunchpadTaskScreen =
  | LaunchpadPlaceholderScreen
  | LaunchpadTextScreen
  | LaunchpadChecklistScreen
  | LaunchpadLogoPickerScreen
  | LaunchpadNamePickerScreen
  | LaunchpadContextScreen
  | LaunchpadChoiceCaptureScreen
  | LaunchpadRankOrderScreen
  | LaunchpadShortTextScreen
  | LaunchpadGoalLoopScreen
  | LaunchpadKnowYourCostScreen
  | LaunchpadSetPriceScreen
  | LaunchpadJobsCoverScreen
  | LaunchpadOfferLoopScreen
  | LaunchpadProductVisionScreen
  | LaunchpadProductSellUpgradeScreen
  | LaunchpadCustomerScreen
  | LaunchpadCompetitorScreen
  | LaunchpadFundingScreen
  | LaunchpadGettingReadyScreen
  | LaunchpadSalesScreen
  | LaunchpadDeliveryScreen
  | LaunchpadProductSalesScreen
  | LaunchpadPictureScreen
  | LaunchpadLevelUpScreen;

/** Silver wrap-up screen templates, shown once the silver's last bronze is done. */
export const LAUNCHPAD_WRAP_UP_TYPES = ["identity-wrap-up", "workbook-summary"] as const;
export type LaunchpadWrapUpType = (typeof LAUNCHPAD_WRAP_UP_TYPES)[number];

/**
 * "Build your identity" wrap-up: the unified logo from the saved answer, with
 * inline editing (choices come from the silver's picker screens).
 */
export type LaunchpadIdentityWrapUp = {
  type: "identity-wrap-up";
  answerKey: string;
  heading: string;
  body?: string;
  finalizeLabel: string;
  /** PLACEHOLDER frame pending Jasper's wrap-up art. */
  placeholder: boolean;
  /** Sections under the logo on the handbook page ("Our vision", "What we sell"). */
  handbookSections?: readonly LaunchpadSummarySection[];
  /** The compiled vision sentence (tracker H19), shown on the wrap-up and the workbook cover. */
  vision?: LaunchpadVisionSpec;
};

/**
 * Tracker H19: a template with {tokens} and [[optional clauses]], filled from
 * saved Level 1 answers. The label wording is open with Cath ("Our vision").
 */
export type LaunchpadVisionSpec = {
  label: string;
  template: string;
  /** {business-type}: the venture noun, lower case. */
  businessType: string;
  offerKey: string;
  whyKey: string;
  causeKey: string;
  /** The Support a cause goal and its percent field ({cause-percent}). */
  causeGoalKey: string;
  causePercentField: string;
  /** The Set your goals loop ({goal-list}). */
  goalLoopId: string;
  /** Grey text until the sentence can be filled. */
  placeholder: string;
};

/** How a summary section shows its answer(s). */
export const LAUNCHPAD_SUMMARY_DISPLAYS = ["list", "ranked", "choice", "text", "sentences"] as const;
export type LaunchpadSummaryDisplay = (typeof LAUNCHPAD_SUMMARY_DISPLAYS)[number];

/**
 * Where a section reads from: an answer key, and for "text" one field of it.
 * Inline edit on the wrap-up (Cath, 4 Nov): a value is editable in place only
 * when editing it does not rewire logic owned by another screen (rank order
 * driving the goal loop, the cause carried into the donate goal, the Parent
 * Hub currency). `editSelection` lets the learner re-pick a selection's
 * options; `editFields` names the fields of a fields answer they may retype.
 */
export type LaunchpadSummarySource = {
  answerKey: string;
  field?: string;
  editSelection?: boolean;
  editFields?: readonly string[];
};

export type LaunchpadSummarySection = {
  id: string;
  label: string;
  display: LaunchpadSummaryDisplay;
  sources: readonly LaunchpadSummarySource[];
};

/**
 * Workbook summary wrap-up: one section per heading, fed by answer keys.
 * Sections with editable sources show a pencil that edits in place on the
 * card (no navigating back); everything else is read-only.
 */
export type LaunchpadSummaryWrapUp = {
  type: "workbook-summary";
  heading: string;
  body?: string;
  finalizeLabel: string;
  sections: readonly LaunchpadSummarySection[];
  /** PLACEHOLDER frame pending wrap-up art. */
  placeholder: boolean;
};

export type LaunchpadWrapUp = LaunchpadIdentityWrapUp | LaunchpadSummaryWrapUp;

export type LaunchpadTask = {
  id: string;
  title: string;
  /** TBC copy. Must not ship as real content. */
  placeholder: boolean;
  screens: readonly LaunchpadTaskScreen[];
  /** Label for the workbook's forward button on this task, e.g. "Save to my workbook". Defaults to Next / Finish. */
  ctaLabel?: string;
  /** One screen per page (context first, then the interaction) instead of all stacked. */
  paged?: boolean;
  /** "real-world": the learner does it away from the app (may take days). Defaults to in-app. */
  kind?: "in-app" | "real-world";
  /**
   * The learner may leave this task open ("Come back to this later") and move
   * on: the next task unlocks, but the silver's wrap-up stays blocked until it
   * is finished. Defaults to false.
   */
  canComeBackLater?: boolean;
};

export type LaunchpadBronze = {
  id: string;
  title: string;
  /** Optional short line under the door title. */
  subtitle?: string;
  placeholder: boolean;
  tasks: readonly LaunchpadTask[];
};

export type LaunchpadSilver = {
  id: string;
  title: string;
  placeholder: boolean;
  bronzes: readonly LaunchpadBronze[];
  /** Optional wrap-up screen once every bronze is done. */
  wrapUp?: LaunchpadWrapUp;
};

/** The gold milestone: the level goal shown on the floor wall. */
export type LaunchpadGold = {
  id: string;
  title: string;
  /** Gold completion screen after the floor's last silver. */
  completion?: LaunchpadGoldCompletion;
};

export type LaunchpadGoldCompletion = {
  heading: string;
  body: string;
  guidance?: string;
  recap?: string;
  buttonLabel: string;
};

export type LaunchpadFloor = {
  level: number;
  /** Short floor name used on the building and in the lift, e.g. "Planning". */
  name: string;
  floorType: LaunchpadFloorType;
  gold: LaunchpadGold;
  silvers: readonly LaunchpadSilver[];
};

/** What one launchpad_venture_versions row stores in `payload`. */
export type LaunchpadVenturePayload = {
  schemaVersion: LaunchpadReadableSchemaVersion;
  ventureId: string;
  /** Shared learner-facing strings. Required on schema 4. */
  surface?: LaunchpadSurfaceCopy;
  floors: readonly LaunchpadFloor[];
  /**
   * TEST COPY. Optional art swap for a business that has no art of its own yet:
   * dog walking art name (paw, bone, treats, beagle, pawtrail, paw-ticket) to
   * the art to show instead. "art-tbc" is the placeholder.
   */
  art?: Readonly<Record<string, string>>;
  /** TEST COPY: service or product business kind (missing means service). */
  kind?: "service" | "product";
};
