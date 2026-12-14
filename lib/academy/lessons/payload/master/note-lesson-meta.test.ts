import { describe, expect, it } from "vitest";

import { lessonMetaFromNotes } from "@/lib/academy/lessons/payload/master/note-lesson-meta";

describe("lesson notes used when Lesson Details has no row", () => {
  it("copies a proposed title, a written skill name, and a completion character", () => {
    expect(
      lessonMetaFromNotes(
        "Lesson title (proposed): The First Saturday. Skill 4, Create Value People Will Pay For (intro).",
      ),
    ).toMatchObject({
      title: "The First Saturday",
      skillName: "Create Value People Will Pay For",
      lead: "",
      skillHint: "",
    });
    expect(
      lessonMetaFromNotes("Lesson title (proposed): Who's Thirsty? Skill 5, Find & Close Simple Opportunities (intro)."),
    ).toMatchObject({
      title: "Who's Thirsty?",
      skillName: "Find & Close Simple Opportunities",
    });
    expect(
      lessonMetaFromNotes(
        "Lesson title (proposed): Mia Names Her Price. Skill 5 (deepen). Explorer Character on completion: Mia.",
      ),
    ).toMatchObject({
      title: "Mia Names Her Price",
      skillName: "",
      lead: "Mia",
      skillHint: "numbered",
      skillNumber: "5",
    });
    expect(
      lessonMetaFromNotes("Lesson title (proposed): Look How Far. All three skills (integration)."),
    ).toMatchObject({
      title: "Look How Far",
      skillHint: "all",
    });
  });

  it("leaves every field blank when Notes do not name them", () => {
    expect(lessonMetaFromNotes("DRAFT: Max plays club soccer.")).toEqual({
      title: "",
      skillName: "",
      lead: "",
      skillHint: "",
      skillNumber: "",
    });
  });
});
