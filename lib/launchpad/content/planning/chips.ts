import type { ChipOption } from "@/lib/launchpad/content/planning/catalog";

/** Labels to chips with stable slug ids. */
export function chips(labels: readonly string[]): ChipOption[] {
  return labels.map((label) => ({ id: label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), label }));
}
