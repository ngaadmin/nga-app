import { describe, expect, it } from "vitest";
import { COMMUNITY_MILESTONES, COMMUNITY_MILESTONE_TOTAL } from "@/lib/community/milestones";

describe("community milestones", () => {
  it("lists real milestones and no fabricated headcount", () => {
    expect(COMMUNITY_MILESTONES.length).toBe(COMMUNITY_MILESTONE_TOTAL);
    expect(COMMUNITY_MILESTONES.length).toBeGreaterThan(0);
    const serialized = JSON.stringify(COMMUNITY_MILESTONES);
    expect(serialized).not.toMatch(/achieverCount|4827|4113|2946|people/);
    for (const milestone of COMMUNITY_MILESTONES) {
      expect(milestone.id.length).toBeGreaterThan(0);
      expect(milestone.label.length).toBeGreaterThan(0);
      expect(milestone).not.toHaveProperty("achieverCount");
    }
  });
});
