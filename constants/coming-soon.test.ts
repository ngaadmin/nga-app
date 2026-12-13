import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COMING_SOON_LINE } from "@/constants/coming-soon";

const files = [
  "components/academy/academy-skill-track.tsx",
  "components/dashboard/launchpad/launchpad-dashboard.tsx",
  "components/dashboard/premium-upgrade-modal.tsx",
  "components/dashboard/settings/subscription-placeholder-panel.tsx",
];

describe("coming soon line", () => {
  it("is the locked sentence, with no dash and no beta", () => {
    expect(COMING_SOON_LINE).toBe("Coming soon. No need to test this right now.");
    expect(COMING_SOON_LINE).not.toMatch(/beta|—|–/i);
  });

  it("is the message on the unfinished screens", () => {
    for (const file of files) {
      const source = readFileSync(path.resolve(__dirname, "..", file), "utf8");
      expect(source).toContain("COMING_SOON_LINE");
      expect(source).not.toContain("isn't open yet");
      expect(source).not.toContain("isn't ready for this test");
      expect(source).not.toContain("still in development");
    }
  });
});
