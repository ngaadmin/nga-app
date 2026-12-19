import type { ScriptedSheet } from "@/lib/launchpad/content/scripted-sheet";

/** Level 6 workbook page copy (Camille, 19 Dec 2026). The page renders only these strings. */
export const BUDGET_SPLIT_WORKBOOK_COPY = {
  title: "My budget split",
  intro: "How I chose to split every dollar I earned across my five jars.",
  moneyMade: "Money I made",
  emptyMoney: "Add how much you made to see your dollar amounts for each jar.",
  recordOnly: "This is a plan only. No real money is moved in the app.",
} as const;

/** Level 6 workbook page. Jar rows are drawn by the shared scripted sheet. */
export function budgetSplitSheet(): ScriptedSheet {
  return {
    id: "budget-split",
    largeScribble: "jar",
    blocks: [{ kind: "budget", heading: BUDGET_SPLIT_WORKBOOK_COPY.title }],
  };
}
