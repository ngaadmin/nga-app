import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  path.resolve(__dirname, "../../supabase/migrations/20261214210000_beta_survey_praise_consent.sql"),
  "utf8",
);

describe("beta survey praise consent migration", () => {
  it("asks for Cath's yes before anyone applies it", () => {
    expect(sql.startsWith("-- Needs Cath's direct yes before applying to production.")).toBe(true);
  });

  it("adds a nullable praise_consent boolean and leaves older rows valid", () => {
    expect(sql).toMatch(
      /ALTER TABLE public\.beta_survey_responses\s+ADD COLUMN IF NOT EXISTS praise_consent boolean NULL;/,
    );
    expect(sql).not.toMatch(/praise_consent boolean NOT NULL/);
    expect(sql).not.toMatch(/CREATE TABLE/i);
    expect(sql).not.toMatch(/DROP /i);
  });
});
