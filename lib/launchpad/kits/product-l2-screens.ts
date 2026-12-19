/**
 * TEST COPY (cursor/launchpad-payload-test-yard).
 * Storybird's approved Level 2 Product Template two-screen swap
 * (/workspace/launchpad-level2-product-handoff.md, approved by Cath 18 Dec 2026).
 *
 * Replaces the service per-category offer-loop ONLY when kit.kind === "product":
 *   Screen A (l2-s1-b1-t1-product-vision): "Picture your products"
 *   Screen B (l2-s1-b1-t2-sell-and-upgrade): "How you will sell and stand out"
 *
 * Every learner-facing string lives on these payload objects (100% content-led).
 */
import type {
  LaunchpadChip,
  LaunchpadProductSellUpgradeScreen,
  LaunchpadProductVisionScreen,
  LaunchpadTask,
} from "@/lib/launchpad/content/types";

export const PRODUCT_VISION_ANSWER_KEY = "l2-product-vision";

export type ProductL2Slots = {
  placeholders: Readonly<Record<string, string>>;
  formats: readonly LaunchpadChip[];
  upgrades: readonly LaunchpadChip[];
};

export function productL2Tasks(slots: ProductL2Slots): [LaunchpadTask, LaunchpadTask] {
  const screenA: LaunchpadProductVisionScreen = {
    id: "l2-s1-b1-t1-product-vision",
    type: "product-vision",
    answerKey: PRODUCT_VISION_ANSWER_KEY,
    servicesFrom: "l1-offer",
    heading: "Picture your products",
    prompt: "What will your pieces actually look like?",
    context: "You picked {l1_offer_list} in Level 1. Now bring those ideas to life.",
    guidance:
      "Have a think about the styles, colors, or themes you want to make. Write a quick description for each one in your own words. You can tweak this any time.",
    placeholders: slots.placeholders,
    fallbackPlaceholder: "Describe the styles, colors, or themes you want to make",
    nextLabel: "Next",
    ctaLabel: "Save to my workbook",
    completionFeedback:
      "Love it! Your product ideas are saved in your workbook. Next up: decide how to package and level up your range.",
    workbookTitle: "My Product Ideas",
    pageIndicator: "Part {current} of {total}",
  };

  const screenB: LaunchpadProductSellUpgradeScreen = {
    id: "l2-s1-b1-t2-sell-and-upgrade",
    type: "product-sell-upgrade",
    answerKey: "l2-offer",
    servicesFrom: "l1-offer",
    heading: "How you will sell and stand out",
    prompt: "Pick how customers can buy your pieces, plus any upgrades you want to offer.",
    guidance:
      "These choices apply across your whole range. Pick at least one selling format and any upgrades that fit your style.",
    formatsHeading: "How will you sell it?",
    formatsHint: "Pick at least 1",
    formats: slots.formats,
    addFormatLabel: "+ Add another format",
    addFormatPlaceholder: "Type another selling format",
    upgradesHeading: "Optional upgrades",
    upgradesHint: "Optional",
    upgrades: slots.upgrades,
    addUpgradeLabel: "+ Add another upgrade",
    addUpgradePlaceholder: "Type another upgrade",
    ctaLabel: "Continue",
    completionFeedback:
      "Locked in! Your selling formats and upgrades are saved across your whole range. Time to test what real buyers want most.",
    workbookHeading: "How I Will Sell and Stand Out",
  };

  return [
    {
      id: "l2-s1-b1-product-vision",
      title: "Picture your products",
      placeholder: false,
      screens: [screenA],
    },
    {
      id: "l2-s1-b1-sell-and-upgrade",
      title: "How you will sell and stand out",
      placeholder: false,
      screens: [screenB],
    },
  ];
}
