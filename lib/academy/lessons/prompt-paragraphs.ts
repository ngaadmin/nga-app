/** Blank lines in a prompt become separate paragraphs. Single line breaks stay. */
export function splitPromptParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split("\n")
        .map((line) => line.replace(/[^\S\n]+/g, " ").trim())
        .join("\n")
        .trim(),
    )
    .filter(Boolean);
}
