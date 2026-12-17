import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const dir = path.join(process.cwd(), "supabase/migrations");
const file = "20261210100000_function_hardening.sql";
const sql = readFileSync(path.join(dir, file), "utf8");

describe("function hardening migration (not applied)", () => {
  it("sorts before the later feedback, age bucket, and parent email migrations", () => {
    const all = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    const later = all.filter((name) => name > file);
    expect(later).toEqual([
      "20261210120000_beta_feedback.sql",
      "20261214150000_parent_email_verification.sql",
      "20261214170000_age_bucket.sql",
      "20261214171000_parent_email_format_check.sql",
      "20261214180000_beta_tester.sql",
      "20261214190000_beta_tester_access.sql",
      "20261214210000_beta_survey_praise_consent.sql",
      "20261216010000_beta_survey_quote_consent.sql",
      "20261217060000_parent_messages_test_copy.sql",
    ]);
  });

  it("revokes handle_new_user from public, anon and authenticated", () => {
    expect(sql).toMatch(
      /revoke all on function public\.handle_new_user\(\) from public, anon, authenticated;/i,
    );
  });

  it("pins search_path on the five trigger functions", () => {
    for (const fn of [
      "set_profiles_updated_at",
      "protect_profile_columns",
      "validate_parent_child_roles",
      "set_learner_progress_updated_at",
      "enforce_learner_signup_rules",
    ]) {
      expect(sql).toContain(`public.${fn}()`);
    }
    expect(sql).toMatch(/set search_path = public, pg_temp/i);
  });

  it("is idempotent: guards on existence and never drops or grants", () => {
    expect(sql).toMatch(/to_regprocedure/);
    expect(sql).not.toMatch(/\bdrop\b/i);
    expect(sql).not.toMatch(/\bgrant\b/i);
  });
});
