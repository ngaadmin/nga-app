import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  path.resolve(__dirname, "../../supabase/migrations/20261216010000_beta_survey_quote_consent.sql"),
  "utf8",
);

describe("beta survey quote consent migration", () => {
  it("asks for Cath's yes and to apply it with the matching app release", () => {
    expect(sql.startsWith(
      "-- Needs Cath's direct yes before applying to production. Apply together with the matching app release.",
    )).toBe(true);
  });

  it("renames the column only when the old name exists and the new name does not", () => {
    expect(sql).toMatch(/DO \$\$/);
    expect(sql).toMatch(/column_name = 'praise_consent'/);
    expect(sql).toMatch(/column_name = 'quote_consent'/);
    expect(sql).toMatch(
      /ALTER TABLE public\.beta_survey_responses\s+RENAME COLUMN praise_consent TO quote_consent;/,
    );
    expect(sql).not.toMatch(/CREATE TABLE/i);
    expect(sql).not.toMatch(/\bDROP\b/);
    expect(sql).not.toMatch(/\bGRANT\b/i);
  });

  it("describes quoting the parent's comments, first name only, and a null for older rows", () => {
    expect(sql).toMatch(
      /COMMENT ON COLUMN public\.beta_survey_responses\.quote_consent IS\s+'Yes or no to quoting the parent''s survey comments on our website and social media, first name only\. Null for rows submitted before the question existed\.';/,
    );
  });
});
