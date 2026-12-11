import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const dir = path.join(process.cwd(), "supabase/migrations");
const file = "20261211110000_function_lockdown.sql";
const sql = readFileSync(path.join(dir, file), "utf8");

const keptForAuthenticated = [
  "public.is_account_declined(uuid)",
  "public.launchpad_jsonb_id_list(jsonb, integer, integer)",
  "public.launchpad_jsonb_text(jsonb, integer)",
  "public.launchpad_jsonb_whole_in(jsonb, numeric, numeric)",
];

const triggerFunctions = [
  "public.set_profiles_updated_at()",
  "public.set_learner_progress_updated_at()",
  "public.set_launchpad_learner_updated_at()",
  "public.parent_tab_pins_touch_updated_at()",
  "public.protect_profile_columns()",
  "public.validate_parent_child_roles()",
  "public.enforce_learner_signup_rules()",
  "public.reject_reserved_guest_username()",
];

describe("function lockdown migration (applied on test only)", () => {
  it("sorts after every existing migration", () => {
    const all = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    expect(all[all.length - 1]).toBe(file);
  });

  it("records the is_account_declined definition unchanged", () => {
    expect(sql).toMatch(/create or replace function public\.is_account_declined\(uid uuid\)/i);
    expect(sql).toMatch(/stable security definer/i);
    expect(sql).toMatch(/set search_path to ''/i);
    expect(sql).toMatch(/uid = auth\.uid\(\)/);
    expect(sql).toMatch(/profiles\.account_status = 'declined'/);
  });

  it("keeps the rule and check functions for logged-in users only", () => {
    for (const fn of keptForAuthenticated) expect(sql).toContain(`'${fn}'`);
    expect(sql).toMatch(/revoke execute on function %s from public, anon'/i);
    expect(sql).toMatch(/grant execute on function %s to authenticated, service_role'/i);
  });

  it("removes direct execute on the eight trigger functions", () => {
    for (const fn of triggerFunctions) expect(sql).toContain(`'${fn}'`);
    expect(triggerFunctions).toHaveLength(8);
    expect(sql).toMatch(/revoke execute on function %s from public, anon, authenticated'/i);
  });

  it("keeps service_role on every function", () => {
    expect(sql).toMatch(/grant execute on function %s to service_role'/i);
  });

  it("leaves load_teacher_class_page and citext alone", () => {
    const statements = sql
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n");
    expect(statements).not.toMatch(/load_teacher_class_page/);
    expect(statements).not.toMatch(/citext/i);
  });

  it("is idempotent: guards on existence and never drops", () => {
    expect(sql).toMatch(/to_regprocedure\(fn\) is not null/i);
    expect(sql).not.toMatch(/\bdrop\b/i);
  });
});
