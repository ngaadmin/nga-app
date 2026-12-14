import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  path.join(process.cwd(), "supabase/migrations/20261214180000_beta_tester.sql"),
  "utf8",
);
const ageBucket = readFileSync(
  path.join(process.cwd(), "supabase/migrations/20261214170000_age_bucket.sql"),
  "utf8",
);

describe("beta tester migration", () => {
  it("adds a default-false flag and protects age_band, age_bucket, and beta_tester", () => {
    expect(sql).toMatch(/add column if not exists beta_tester boolean not null default false/i);
    expect(sql).toMatch(/new\.age_band is distinct from old\.age_band/i);
    expect(sql).toMatch(/new\.age_bucket is distinct from old\.age_bucket/i);
    expect(sql).toMatch(/new\.beta_tester is distinct from old\.beta_tester/i);
  });

  it("keeps age_band in the age bucket trigger and ensures the column exists", () => {
    expect(ageBucket).toMatch(/add column if not exists age_band text/i);
    expect(ageBucket).toMatch(/new\.age_band is distinct from old\.age_band/i);
    expect(ageBucket).toMatch(/new\.age_bucket is distinct from old\.age_bucket/i);
  });
});
