/**
 * Lesson Details is the source for a title, lead, and skill.
 * When that tab has no row, a Notes cell may still carry a proposed title
 * or a completion character. The words are copied from the cell.
 */

export type NoteLessonMeta = {
  title: string;
  skillName: string;
  /** Lead named as the completion character, when the note says so. */
  lead: string;
  /** Set when Notes mention a skill number or "all three skills" without a name. */
  skillHint: "" | "numbered" | "all";
  skillNumber: string;
};

export function lessonMetaFromNotes(notes: string): NoteLessonMeta {
  const block = notes.replace(/\r\n/g, "\n");
  const titleLine = /Lesson title \(proposed\):\s*(.+)/i.exec(block);
  let title = "";
  if (titleLine?.[1]) {
    const rest = titleLine[1].trim();
    const sentence = /^(.+?[.?!])(?=\s|$)/.exec(rest);
    const raw = (sentence?.[1] ?? rest).trim();
    title = raw.endsWith(".") ? raw.slice(0, -1).trim() : raw;
  }
  const skill = /Skill\s+\d+\s*,\s*([^(\n]+?)(?=\s*\(|\s*\.|$)/i.exec(block);
  const skillName = skill?.[1]?.trim().replace(/[.\s]+$/, "") ?? "";
  const lead = /Character on completion:\s*([A-Za-z]+)/i.exec(block)?.[1]?.trim() ?? "";
  const skillNumber = /Skill\s+(\d+)\b/i.exec(block)?.[1] ?? "";
  const skillHint: NoteLessonMeta["skillHint"] = skillName
    ? ""
    : skillNumber
      ? "numbered"
      : /all three skills/i.test(block)
        ? "all"
        : "";
  return { title, skillName, lead, skillHint, skillNumber };
}
