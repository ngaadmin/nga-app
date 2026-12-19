import type { LaunchpadBronze, LaunchpadPickerOption } from "@/lib/launchpad/content/types";

/**
 * TEST COPY (cursor/launchpad-payload-test-yard).
 * Storybird's two product-category Milestone 3 (Level 3 > Test & Tweak) template
 * bronzes: "Design your product" (l3-s3-b0) and "Make, check and package your
 * first batch" (l3-s3-b3). Template copy is business-agnostic; every business-
 * specific option list comes from the product kit's payload slots.
 */
export type ProductM3Slots = {
  designOptions: readonly LaunchpadPickerOption[];
  designFeature1: readonly LaunchpadPickerOption[];
  designFeature2: readonly LaunchpadPickerOption[];
  batchMethods: readonly LaunchpadPickerOption[];
  qualityChecks: readonly LaunchpadPickerOption[];
  packaging: readonly LaunchpadPickerOption[];
};

const BATCH_SIZES: readonly LaunchpadPickerOption[] = [
  { id: "5", label: "5" },
  { id: "6", label: "6" },
  { id: "8", label: "8" },
  { id: "10", label: "10" },
];

export function productM3Bronzes(slots: ProductM3Slots, careForPlural: string): { designBronze: LaunchpadBronze; batchBronze: LaunchpadBronze } {
  const designBronze: LaunchpadBronze = {
    id: "l3-s3-b0",
    title: "Design your product",
    placeholder: false,
    tasks: [
      {
        id: "l3-s3-b0-t1",
        title: "Design your product",
        paged: true,
        placeholder: false,
        screens: [
          {
            id: "l3-s3-b0-t1-s1",
            type: "choice-capture",
            mode: "multi",
            answerKey: "l3-product-designs",
            prompt: "Which designs will you try first?",
            context: "Before you make anything, decide what your first designs will look like. A clear design makes your practice run much easier to judge.",
            guidance: "Pick one or two designs to start with. You can add more later.",
            options: [...slots.designOptions],
          },
          {
            id: "l3-s3-b0-t1-s2",
            type: "short-text",
            mode: "paragraph",
            answerKey: "l3-product-design-plan",
            prompt: "Finish your design plan.",
            context: "The look, the ingredients or materials, and small details turn an idea into a design you can actually make.",
            guidance: "Fill in each blank. Pick from the list, or type your own idea.",
            parts: [
              { kind: "text", text: "My first designs will feature " },
              { kind: "field", field: "feature1" },
              { kind: "text", text: " and " },
              { kind: "field", field: "feature2" },
              { kind: "text", text: ". In my practice run, I want to test " },
              { kind: "field", field: "detail" },
              { kind: "text", text: "." },
            ],
            fields: [
              { name: "feature1", input: "choice", label: "Design feature 1", options: [...slots.designFeature1] },
              { name: "feature2", input: "choice", label: "Design feature 2", options: [...slots.designFeature2] },
              { name: "detail", input: "text", label: "Practice run detail", hint: "a shape, a pattern or a small detail", maxLength: 80 },
            ],
          },
        ],
      },
    ],
  };

  const batchBronze: LaunchpadBronze = {
    id: "l3-s3-b3",
    title: "Make, check and package your first batch",
    placeholder: false,
    tasks: [
      {
        id: "l3-s3-b3-t1",
        title: "Make, check and package your first batch",
        paged: true,
        placeholder: false,
        screens: [
          {
            id: "l3-s3-b3-t1-s1",
            type: "short-text",
            mode: "paragraph",
            answerKey: "l3-product-batch-plan",
            prompt: "Plan your first batch.",
            context: "Your design is tested and tweaked. Now plan a small first batch, so you have stock ready to sell.",
            guidance: "Pick a small number you can make well. A small batch is easier to check.",
            parts: [
              { kind: "text", text: "For my first batch, I will make " },
              { kind: "field", field: "batchSize" },
              { kind: "text", text: ` ${careForPlural}. I will make each one from ` },
              { kind: "field", field: "batchMethod" },
              { kind: "text", text: "." },
            ],
            fields: [
              { name: "batchSize", input: "choice", label: "Batch size", options: BATCH_SIZES, defaultValue: "8" },
              { name: "batchMethod", input: "choice", label: "Batch method", options: [...slots.batchMethods] },
            ],
          },
          {
            id: "l3-s3-b3-t1-s2",
            type: "choice-capture",
            mode: "multi",
            answerKey: "l3-product-quality",
            prompt: "What will you check on every item in your batch?",
            context: "Customers notice the details. A quick check on every item keeps your whole batch looking its best.",
            guidance: "Pick every check you will do. These become your quality checklist.",
            options: [...slots.qualityChecks],
          },
          {
            id: "l3-s3-b3-t1-s3",
            type: "choice-capture",
            mode: "multi",
            answerKey: "l3-product-packaging",
            prompt: "How will you package your products so each one looks great and stays protected?",
            context: "Good packaging shows off your product and protects it on the way to the customer.",
            guidance: "Pick what you will use. Choose packaging after your items are made, so it fits.",
            options: [...slots.packaging],
          },
        ],
      },
    ],
  };

  return { designBronze, batchBronze };
}
