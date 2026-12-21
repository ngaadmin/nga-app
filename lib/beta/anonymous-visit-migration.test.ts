import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  path.resolve(__dirname, "../../supabase/migrations/20261221020000_beta_anonymous_visits.sql"),
  "utf8",
);

describe("beta_anonymous_visits migration", () => {
  it("creates the anonymous funnel table with the requested columns", () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.beta_anonymous_visits/);
    expect(sql).toMatch(/device_id text PRIMARY KEY/);
    expect(sql).toMatch(/first_path text NOT NULL/);
    expect(sql).toMatch(/last_path text NOT NULL/);
    expect(sql).toMatch(/referrer_host text/);
    expect(sql).toMatch(/utm_source text/);
    expect(sql).toMatch(/landed_at timestamptz NOT NULL DEFAULT now\(\)/);
    expect(sql).toMatch(/entered_app_at timestamptz/);
    expect(sql).toMatch(/survey_opened_at timestamptz/);
    expect(sql).toMatch(/last_seen_at timestamptz NOT NULL DEFAULT now\(\)/);
    expect(sql).toMatch(/visit_count integer NOT NULL DEFAULT 1/);
  });

  it("indexes landed_at for daily reporting", () => {
    expect(sql).toMatch(
      /CREATE INDEX IF NOT EXISTS beta_anonymous_visits_landed_at_idx\s+ON public\.beta_anonymous_visits \(landed_at DESC\)/,
    );
  });

  it("enables RLS and grants clients no table access", () => {
    expect(sql).toMatch(/ALTER TABLE public\.beta_anonymous_visits ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(
      /REVOKE ALL ON TABLE public\.beta_anonymous_visits FROM PUBLIC, anon, authenticated/,
    );
    expect(sql).not.toMatch(/CREATE POLICY/);
    expect(sql).not.toMatch(/GRANT[^;]*ON TABLE public\.beta_anonymous_visits TO[^;]*(anon|authenticated)/);
  });

  it("records visits through a service-role-only SECURITY DEFINER function", () => {
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION public\.record_beta_anonymous_visit/);
    expect(sql).toMatch(/SECURITY DEFINER/);
    expect(sql).toMatch(/SET search_path = public, pg_temp/);
    expect(sql).toMatch(
      /REVOKE ALL ON FUNCTION public\.record_beta_anonymous_visit\(text, text, text, text, text\)\s+FROM PUBLIC, anon, authenticated/,
    );
    expect(sql).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.record_beta_anonymous_visit\(text, text, text, text, text\)\s+TO service_role/,
    );
    expect(sql).toMatch(/visit_count = public\.beta_anonymous_visits\.visit_count \+ 1/);
    expect(sql).toMatch(/COALESCE\(public\.beta_anonymous_visits\.entered_app_at, now\(\)\)/);
    expect(sql).toMatch(/COALESCE\(public\.beta_anonymous_visits\.survey_opened_at, now\(\)\)/);
    expect(sql).toMatch(
      /referrer_host = COALESCE\(public\.beta_anonymous_visits\.referrer_host, EXCLUDED\.referrer_host\)/,
    );
    expect(sql).toMatch(
      /utm_source = COALESCE\(public\.beta_anonymous_visits\.utm_source, EXCLUDED\.utm_source\)/,
    );
  });
});
