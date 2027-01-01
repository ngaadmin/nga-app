import { MEDAL_CLOSURE_ASSET_BASE } from "@/lib/academy/lessons/medal-closure/medal-closure-gate";
import { getMedalIllustrationPathForSkill } from "@/lib/academy/illustrations/medal-registry";
import { skillsForLevel, type SkillLevelId } from "@/lib/skills/skills-registry";

export type MedalClosureSkill = {
  skillNumber: number;
  skillName: string;
  skillSlug: string;
  silverMedalSrc: string;
  goldMedalSrc: string;
};

const SLOT_FRONTS = {
  silver: [
    ["silver-front-disc", "silver-front-ribbon"],
    ["s2-silver-front-disc", "s2-silver-front-ribbon"],
    ["s3-silver-front-disc", "s3-silver-front-ribbon"],
  ],
  gold: [
    ["gold-front-disc", "gold-front-ribbon"],
    ["s2-gold-front-disc", "s2-gold-front-ribbon"],
    ["s3-gold-front-disc", "s3-gold-front-ribbon"],
  ],
} as const;

/** Module 1 faces are the locked prototype art. Later modules use that module's medal pictures. */
export function medalClosureSkills(moduleNumber: number): MedalClosureSkill[] {
  const level = Math.min(6, Math.max(1, moduleNumber)) as SkillLevelId;
  return skillsForLevel(level).map((skill) => ({
    skillNumber: skill.skillNumber,
    skillName: skill.skillName,
    skillSlug: skill.skillSlug,
    silverMedalSrc: getMedalIllustrationPathForSkill(skill.skillNumber, "silver"),
    goldMedalSrc: getMedalIllustrationPathForSkill(skill.skillNumber, "gold"),
  }));
}

export function medalClosureFront(
  moduleNumber: number,
  slot: 0 | 1 | 2,
  tier: "silver" | "gold",
  skill: MedalClosureSkill,
): { disc: string; ribbon: string; shineMask: string } {
  const base = MEDAL_CLOSURE_ASSET_BASE;
  if (moduleNumber === 1) {
    const [disc, ribbon] = SLOT_FRONTS[tier][slot];
    return {
      disc: `${base}/${disc}.png`,
      ribbon: `${base}/${ribbon}.png`,
      shineMask: tier === "gold" ? skill.goldMedalSrc : skill.silverMedalSrc,
    };
  }
  return {
    disc: tier === "gold" ? skill.goldMedalSrc : skill.silverMedalSrc,
    ribbon: `${base}/${tier === "gold" ? "gold-front-ribbon" : "silver-front-ribbon"}.png`,
    shineMask: tier === "gold" ? skill.goldMedalSrc : skill.silverMedalSrc,
  };
}
