/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Slot manifest for a service
 * business kit. The shared template (content/launchpad/kits/service-template.json)
 * is the dog walking payload with every slot below lifted out as {"$slot": id}
 * and the business words in shared copy turned into [[token]] fill-ins.
 *
 * A path is "screen:<screen id>/<key>/<index>..." or "surface/<key>/...".
 * "{ventureId}" in a path is the kit's venture id. A slot with more than one
 * path writes the same value to each (Level Up keeps its content three times).
 */

export type KitSlotKind = "options" | "catalogs" | "cost-items" | "restock" | "sections" | "pairs" | "icons" | "page" | "fields" | "text" | "labels";

export type KitSlot = {
  id: string;
  kind: KitSlotKind;
  paths: readonly string[];
  /** Row in the bespoke-items sheet (column A number). */
  sheetRows: readonly string[];
  /** Derived by the reader from other slots when the sheet leaves it empty. */
  derivedFrom?: string;
  /** labels kind: which item of the kit list each path takes (default: the path's own position). */
  indexes?: readonly number[];
  note?: string;
};

const LEVEL_UP = ["l7-s1-b1-t1-s1", "l7-s1-b2-t1-s1", "l7-s1-b3-t1-s1"];
const levelUp = (rest: string) => LEVEL_UP.map((id) => `screen:${id}/content/${rest}`);

export const KIT_SLOTS: readonly KitSlot[] = [
  { id: "l1-offer", kind: "options", paths: ["screen:l1-s1-b1-t1-s2/options"], sheetRows: ["1"] },
  { id: "logo.icons", kind: "icons", paths: ["screen:l1-s3-b2-t1-icon/iconSets/{ventureId}"], sheetRows: ["3"], note: "3 icons. Undrawn icons use the lettered placeholder glyph." },
  { id: "l2-offer.catalogs", kind: "catalogs", paths: ["screen:l2-s1-b1-t1-offer/catalogs"], sheetRows: ["4", "5"], note: "Packages (row 4) and extras (row 5) per Level 1 service." },
  { id: "lookup.marketing", kind: "cost-items", paths: ["screen:l2-s2-b1-t1-costs/marketing"], sheetRows: ["U1-U3"] },
  { id: "lookup.starter_gear", kind: "cost-items", paths: ["screen:l2-s2-b1-t1-costs/starterGear"], sheetRows: ["U4-U17"] },
  { id: "lookup.restock", kind: "restock", paths: ["screen:l2-s2-b1-t1-costs/ongoing"], sheetRows: ["U19-U20"] },
  { id: "l2-competitors.addons", kind: "options", paths: ["screen:l2-s2-b2-t1-competitors/addons"], sheetRows: ["6"] },
  { id: "l2-competitors.ideas", kind: "options", paths: ["screen:l2-s2-b2-t1-competitors/ideas"], sheetRows: ["7"] },
  { id: "l2-competitors.default-idea", kind: "text", paths: ["screen:l2-s2-b2-t1-competitors/defaultIdea"], sheetRows: ["7"], derivedFrom: "l2-competitors.ideas (the first idea)" },
  {
    id: "l2-competitors.idea-blocks",
    kind: "pairs",
    paths: ["screen:l2-s2-b2-t1-competitors/ideaBlocks"],
    sheetRows: [],
    note: "Add-on rules: picking the add-on hides the idea that repeats it. Not on the sheet; each kit keeps its own in content/launchpad/kits/rules/<ventureId>.json. Empty is allowed.",
  },
  { id: "agree_the_job.sections", kind: "sections", paths: ["screen:l3-s1-b2-t1-s1/agreeSections"], sheetRows: ["9"] },
  { id: "marketing_materials.hooks", kind: "options", paths: ["screen:l4-s1-b2-t1-s1/hooks"], sheetRows: ["11"] },
  { id: "marketing_materials.proofs", kind: "options", paths: ["screen:l4-s1-b2-t1-s1/proofs"], sheetRows: ["12"] },
  { id: "marketing_materials.proof-pairs", kind: "pairs", paths: ["screen:l4-s1-b2-t1-s1/proofFlyerPairs"], sheetRows: ["12", "13"], derivedFrom: "proofs that start with a shared flyer extra line" },
  { id: "l7-grow.referral.options", kind: "options", paths: levelUp("grow/ideas/0/options"), sheetRows: ["15"] },
  { id: "l7-grow.bundle.options", kind: "options", paths: levelUp("grow/ideas/2/options"), sheetRows: ["17"] },
  { id: "l7-grow.new-service.options", kind: "options", paths: levelUp("grow/ideas/3/options"), sheetRows: ["18"], derivedFrom: "l1-offer (Q5: the Level 1 services only)" },
  { id: "l7-grow.expand.options", kind: "options", paths: levelUp("grow/ideas/4/options"), sheetRows: ["19"] },
  { id: "l7-reflect.statements", kind: "options", paths: levelUp("statements"), sheetRows: ["21"] },
  { id: "workbook.taking-order.page-1", kind: "page", paths: ["surface/templates/pages/0"], sheetRows: ["20"] },
  { id: "workbook.taking-order.page-2-fields", kind: "fields", paths: ["surface/templates/pages/1/fields"], sheetRows: ["20"] },
  { id: "surface.service-names", kind: "labels", paths: ["surface/sheets/service1", "surface/sheets/service4", "surface/costs/service1"], sheetRows: ["1"], derivedFrom: "l1-offer", indexes: [0, 3, 0], note: "Every Level 1 service name, in order, once each. Three old surface keys (not read by the screens) take one item each by position: sheets.service1 and costs.service1 take service 1 (the main service), sheets.service4 takes service 4." },
];

/** Per-kit words. [[Token]] (capital first letter) gives the capitalized value. */
export const KIT_TOKENS = [
  { id: "business_type", sheetRow: "T1" },
  { id: "venture_noun", sheetRow: "T2" },
  { id: "product_phrase", sheetRow: "T3" },
  { id: "customer_noun", sheetRow: "T4" },
  { id: "care_for_noun", sheetRow: "T5" },
  { id: "care_for_plural", sheetRow: "T11" },
  { id: "job_noun", sheetRow: "T6" },
  { id: "job_noun_plural", sheetRow: "T12" },
  { id: "competitor_noun", sheetRow: "T7" },
  { id: "competitor_short", sheetRow: "T13" },
  { id: "competitor_heading", sheetRow: "T14" },
  { id: "pet_noun", sheetRow: "T8" },
  { id: "finish_business_line", sheetRow: "T9" },
  { id: "workbook_scribble", sheetRow: "T10" },
] as const;

export type KitTokenId = (typeof KIT_TOKENS)[number]["id"];

/** Shared lists Cath marked "nothing business-specific". They live in the template, not in a kit. */
export const SHARED_ROWS = [
  { row: "8", id: "find_customers.channels" },
  { row: "10", id: "sales_channels.channels" },
  { row: "13", id: "marketing_materials.flyer-extra" },
  { row: "14", id: "l7-grow.ideas" },
  { row: "16", id: "l7-grow.prepaid.options" },
] as const;

/** Dropped rows (Cath, 17 Dec 2026). */
export const DROPPED_ROWS = [{ row: "2", id: "l1-goal-help-others.benefit", why: "Help Others benefits dropped. The screen no longer has the dropdown." }] as const;

/** Business art roles (scribbles). Each kit's art map gives the file; art-tbc is the placeholder. */
export const BUSINESS_ART = ["motif", "motif-long", "motif-pack", "mascot", "trail", "kit"] as const;

/**
 * TEST COPY: business-specific image files outside the scribble set (Storybird, 17 Dec 2026).
 * A kit without its own file points each one at a local placeholder. Nothing is uploaded anywhere.
 */
export const BUSINESS_FILE_ART: Readonly<Record<string, string>> = {
  "poster-draft": "/launchpad/placeholders/poster-art-tbc.png",
  "poster-a4": "/launchpad/placeholders/blank-poster-A4-art-tbc.pdf",
  "poster-letter": "/launchpad/placeholders/blank-poster-Letter-art-tbc.pdf",
  "tracker-example": "/launchpad/placeholders/order-tracker-art-tbc.png",
  "tracker-a4": "/launchpad/placeholders/blank-tracker-A4-art-tbc.pdf",
  "tracker-letter": "/launchpad/placeholders/blank-tracker-Letter-art-tbc.pdf",
};

/**
 * TEST COPY. Template lines that assume a service (a job done at a time and place).
 * The template holds each as {"$kind": {"service": <today's line>, "product": null}}.
 * A kit with kind "product" must supply the product line before it can build: an
 * empty product variant fails the validator. No product wording is written yet.
 * The full list (including slot values and shared code) is in product-fit-list.md.
 */
export const PRODUCT_L2_SLOTS = [
  "l2-product.vision.placeholders",
  "l2-sell-formats",
  "l2-upgrades",
] as const;

export const PRODUCT_M3_SLOTS = [
  "l3-product.design.options",
  "l3-product.design.feature1",
  "l3-product.design.feature2",
  "l3-product.batch.methods",
  "l3-product.batch.qualityChecks",
  "l3-product.batch.packaging",
] as const;

export const PRODUCT_L5_SLOTS = [
  "l5-product.stall.displayOption1",
  "l5-product.stall.displayOption2",
  "l5-product.stall.displayOption6",
  "l5-product.stall.specialFeatures",
  "l5-product.stall.saleStepPack",
  "l5-product.stall.saleStepAsk",
  "l5-product.restock.categories",
] as const;

export const KIND_VARIANTS: readonly { id: string; path: string; product: string; why: string }[] = [
  { id: "offer-when-title", path: "screen:l2-s1-b1-t1-offer/copy/whenTitle", product: "When can you make and sell?", why: "Asks when the learner can work; a product is made ahead, not done at a time." },
  { id: "sheets-times-asked", path: "surface/sheets/wantedWalks", product: "Items customers asked for", why: "Customers ask for a product, not a time slot." },
  { id: "pricing-restock-example", path: "screen:l2-s2-b3-t1-price/copy/howTo", product: "For example, one [[care_for_noun]] at $15: restock for that [[care_for_noun]] is $1.00, so you keep $14.00.", why: "Costs a visit; a product costs per item made (materials per piece)." },
  { id: "costs-ongoing-card", path: "screen:l2-s2-b1-t1-costs/copy/ongoingCard", product: "Costs that repeat for each [[care_for_noun]] you make.", why: "Ongoing costs per job; a product has costs per item or per batch." },
  { id: "costs-ongoing-intro", path: "screen:l2-s2-b1-t1-costs/copy/ongoingIntro", product: "These costs repeat for each [[care_for_noun]]. Work out the ongoing costs for each product line, one at a time. Put 0 for anything you already have.", why: "Same: costs repeat per job." },
  { id: "costs-totals-intro", path: "screen:l2-s2-b1-t1-costs/copy/totalsIntro", product: "Quick check before your handbook. Start-up is what you spend to open; ongoing costs repeat for each [[care_for_noun]].", why: "Same: costs repeat per job." },
  { id: "template-customer-booking", path: "surface/templates/pages/1/title", product: "Customer order", why: "A booking; a product takes an order." },
  { id: "template-booking-form-title", path: "surface/templates/pages/4/title", product: "My customer order form", why: "A booking form; a product needs an order form." },
  { id: "template-booking-day-time", path: "surface/templates/pages/4/fields/3/label", product: "Make-by and ready-by dates", why: "Day and time of the job; a product needs a pickup or delivery date." },
  { id: "order-guidance", path: "screen:l4-s2-b1-t1-s1/order/guidance", product: "Pick where you will keep your orders. Track each order's make-by and ready-by dates so nothing slips.", why: "Calendar repeats regular jobs; products are one-off or restocked orders." },
  { id: "order-repeat-screen", path: "screen:l4-s2-b1-t1-s1/order/repeatScreen", product: "For every order, you will write down the make-by and ready-by dates so it never slips.", why: "Repeat bookings for a regular job." },
  { id: "order-repeat-line", path: "screen:l4-s2-b1-t1-s1/order/repeatLine", product: "For every order, I will write down the make-by and ready-by dates so it never slips.", why: "Repeat bookings for a regular job (workbook line)." },
  { id: "order-reminder-night-before", path: "screen:l4-s2-b1-t1-s1/order/reminderOptions/0/label", product: "before the make-by date", why: "A reminder the night before a job." },
  { id: "checklist-same-every-visit", path: "screen:l4-s1-b2-t1-s1/pieceFields/1/options/2/label", product: "Made by hand", why: "Same person every visit." },
  { id: "delivery-booking-note", path: "screen:l3-s1-b2-t1-s1/note", product: "When an order comes in, write these on the {strong} template in your workbook.", why: "When a booking comes in." },
  { id: "delivery-day-before-heading", path: "screen:l3-s1-b3-t1-s1/deliverBlocks/0/heading", product: "Before pickup or handover", why: "One day before the job." },
  { id: "practice-polish-times", path: "screen:l3-s3-b2-t1-s1/polishQuestions/2/prompt", product: "Did the designs and options work for you?", why: "Asks whether the available times worked; a product buyer picks a product, not a time." },
  { id: "ready-travel-before", path: "screen:l5-s2-b1-t1-s1/ready/travelBefore", product: "I will get my orders ready for handover by ", why: "Travel to the job; a product is handed over or delivered." },
  { id: "ready-about-day-time", path: "screen:l5-s2-b1-t1-s1/ready/aboutOptions/0/label", product: "the ready-by date and handover", why: "Confirm the day and time of the job." },
  { id: "ready-pack-night-before", path: "screen:l5-s2-b1-t1-s1/ready/packOptions/0/label", product: "before the ready-by date", why: "Pack the night before the job." },
  { id: "customer-intro", path: "screen:l2-s1-b2-t1-customers/copy/intro", product: "Ask three people who wear or buy [[business_type]]. Pick the items that got the biggest reaction, and add your own if needed.", why: "Buyer phrasing for product businesses (removes Row 7 'have pieces' and 'they')." },
  { id: "customer-guidance", path: "screen:l2-s1-b2-t1-customers/guidance", product: "Ask a few people. Write down how many, whether you got a yes, and which items got the biggest reaction.", why: "Removes 'they/them' on learner-facing product screen." },
  { id: "customer-sentence", path: "screen:l2-s1-b2-t1-customers/sentence", product: "I asked {number} people about {product}. The answer to my idea was {yesNo}. The items that got the biggest reaction:", why: "Removes 'They' on learner-facing product screen." },
  { id: "competitor-prices-intro", path: "screen:l2-s2-b2-t1-competitors/copy/pricesIntro", product: "For each product you offer, choose what competitors include and enter the average price.", why: "Product instead of service." },
  { id: "competitor-extras-intro", path: "screen:l2-s2-b2-t1-competitors/copy/extrasIntro", product: "Choose the upgrades other sellers often include, then pick one way you could stand out.", why: "Upgrades instead of extras; removes 'they'." },
  { id: "competitor-add-job", path: "screen:l2-s2-b2-t1-competitors/copy/addJob", product: "Add another product", why: "Product instead of job." },
  { id: "competitor-add-extra", path: "screen:l2-s2-b2-t1-competitors/copy/addExtra", product: "Add another upgrade", why: "Upgrade instead of extra." },
  { id: "price-guidance", path: "screen:l2-s2-b3-t1-price/copy/guidance", product: "Start with the prices you found other businesses charge for the products you researched and the tool will tell you how much you will have left after you cover the costs to make each item. Then adjust your prices to what you want to charge your customers.", why: "Product wording instead of services/job." },
  { id: "price-empty-services", path: "screen:l2-s2-b3-t1-price/copy/emptyServices", product: "You have not chosen a product yet. You can still continue.", why: "Product instead of service." },
  { id: "jobs-need-price", path: "screen:l2-s2-b4-t1-jobs/copy/needPrice", product: "Finish Set the price first. Each product needs a price that leaves you something.", why: "Product instead of service." },
  { id: "surface-offer-this-service", path: "surface/offer/thisService", product: "this product", why: "Product instead of service." },
  { id: "surface-offer-extras-lead", path: "surface/offer/extrasLead", product: "Upgrades I can add:", why: "Upgrades instead of Extras." },
  { id: "surface-offer-add-extra", path: "surface/offer/addExtra", product: "Add another upgrade (optional)", why: "Upgrade instead of extra." },
  { id: "surface-offer-pick-service", path: "surface/offer/pickService", product: "Pick a product in Level 1 first.", why: "Product instead of service." },
  { id: "surface-competitor-own-extras", path: "surface/competitor/ownExtras", product: "Upgrades I added", why: "Upgrades instead of Extras." },
  { id: "surface-costs-no-service", path: "surface/costs/noService", product: "You have not chosen a product yet. You can still mark this done.", why: "Product instead of service." },
  { id: "surface-costs-done-stays-off", path: "surface/costs/doneStaysOff", product: "Done stays off until every product has a cost.", why: "Product instead of service." },
  { id: "surface-costs-every-calculated", path: "surface/costs/everyCalculated", product: "Every product calculated", why: "Product instead of service." },
  { id: "surface-price-each-service", path: "surface/price/eachService", product: "Each product has its own price and its own unit cost.", why: "Product instead of service." },
  { id: "surface-ready-which-service", path: "surface/ready/whichService", product: "Which product", why: "Product instead of service." },
  { id: "surface-sales-main-service", path: "surface/sales/mainService", product: "Your main product", why: "Product instead of service." },
  { id: "surface-sales-second-service", path: "surface/sales/secondService", product: "Second product to list", why: "Product instead of service." },
  { id: "surface-templates-service-package", path: "surface/templates/pages/4/fields/2/label", product: "Product and format", why: "Product instead of service." },
  { id: "surface-sheets-people-interested", path: "surface/sheets/peopleInterested", product: "people. Top interest:", why: "Removes They on learner-facing product workbook." },
  { id: "surface-jobs-cover-mine", path: "surface/jobs/coverMine", product: "Sales to cover my costs", why: "A product business counts sales, not jobs (workbook Page 8)." },
  { id: "surface-jobs-in-a-typical-week", path: "surface/jobs/inATypicalWeek", product: "In a typical week, I'll sell ", why: "A product business sells items, not jobs (workbook Page 8)." },
  { id: "surface-competitor-often-include", path: "surface/competitor/oftenInclude", product: "Other sellers often include", why: "Removes They on What others offer screen." },
];
