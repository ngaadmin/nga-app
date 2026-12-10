import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  path.resolve(__dirname, "../../supabase/migrations/20261210120000_beta_feedback.sql"),
  "utf8",
);

describe("beta_feedback migration", () => {
  it("enables row level security", () => {
    expect(sql).toMatch(/ALTER TABLE public\.beta_feedback ENABLE ROW LEVEL SECURITY/);
  });

  it("grants clients INSERT only, never SELECT", () => {
    expect(sql).toMatch(/GRANT INSERT ON TABLE public\.beta_feedback TO anon, authenticated/);
    expect(sql).not.toMatch(/GRANT[^;]*SELECT[^;]*TO[^;]*(anon|authenticated)/);
  });

  it("has insert policies only, and no select, update or delete policy", () => {
    const policies = [...sql.matchAll(/CREATE POLICY\s+\S+\s+ON public\.beta_feedback\s+FOR (\w+)/g)].map(
      (match) => match[1],
    );
    expect(policies).toEqual(["INSERT", "INSERT"]);
  });

  it("keeps guests anonymous and limits signed-in inserts to parent and teacher accounts", () => {
    expect(sql).toMatch(/TO anon\s+WITH CHECK \(user_id IS NULL\)/);
    expect(sql).toMatch(/user_id = auth\.uid\(\)/);
    expect(sql).toMatch(/account_role IN \('parent_master', 'teacher'\)/);
  });
});
