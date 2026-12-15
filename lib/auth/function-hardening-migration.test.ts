import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const dir = path.join(process.cwd(), "supabase/migrations");
const file = "20261210100000_function_hardening.sql";
const sql = readFileSync(path.join(dir, file), "utf8");

describe("function hardening migration (not applied)", () => {
  it("sorts after every migration that existed when it was added", () => {
    const all = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    // The 11 Dec 2026 function lockdown migration was added after this one.
    expect(all.indexOf(file)).toBeGreaterThan(0);
    expect(all.slice(0, all.indexOf(file)).every((f) => f < file)).toBe(true);
    expect(all.filter((f) => f > file && f !== "20261211110000_function_lockdown.sql")).toEqual([]);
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
