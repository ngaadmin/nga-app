import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Parent Hub messages.
 * Rows are written by the database (trigger on launchpad_learner_ventures),
 * never by the app. Reads here use the parent id from the session and only
 * the children linked to that parent, the same rule as the table's RLS.
 * No email is ever sent for a message.
 */
export type ParentMessage = {
  id: string;
  childId: string;
  body: string;
  createdAt: string;
  readAt: string | null;
};

const LIMIT = 50;

export async function readParentMessages(parentId: string, childIds: readonly string[]): Promise<ParentMessage[]> {
  if (!parentId || childIds.length === 0) return [];
  try {
    const { data, error } = await createAdminClient()
      .from("parent_messages")
      .select("id, child_id, body, created_at, read_at")
      .eq("parent_id", parentId)
      .in("child_id", [...childIds])
      .order("created_at", { ascending: false })
      .limit(LIMIT);
    if (error || !data) return [];
    return data.map((row) => ({
      id: String(row.id),
      childId: String(row.child_id),
      body: String(row.body),
      createdAt: String(row.created_at),
      readAt: row.read_at ? String(row.read_at) : null,
    }));
  } catch {
    // No table yet (production) or a read error: the inbox stays empty.
    return [];
  }
}

export async function countUnreadParentMessages(parentId: string, childIds: readonly string[]): Promise<number> {
  if (!parentId || childIds.length === 0) return 0;
  try {
    const { count, error } = await createAdminClient()
      .from("parent_messages")
      .select("id", { count: "exact", head: true })
      .eq("parent_id", parentId)
      .in("child_id", [...childIds])
      .is("read_at", null);
    return error ? 0 : (count ?? 0);
  } catch {
    return 0;
  }
}
