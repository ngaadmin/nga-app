import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  path.resolve(__dirname, "../../supabase/migrations/20261214210000_beta_survey_praise_consent.sql"),
  "utf8",
);

describe("beta survey praise consent migration", () => {
  it("keeps the applied SQL and notes the rename that supersedes it", () => {
    expect(sql.startsWith("-- Superseded by 20261216010000_beta_survey_quote_consent.sql.")).toBe(
      true,
    );
    expect(sql).toContain("-- Needs Cath's direct yes before applying to production.");
    expect(sql).toContain("This file's SQL is already applied. Do not edit it.");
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
