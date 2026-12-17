"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Marks the signed-in
 * parent's messages read. Runs as the parent (not the service role), so the
 * table's RLS decides which rows can change: only their own.
 */
export async function markParentMessagesRead(ids: readonly string[]): Promise<{ ok: boolean; marked: number }> {
  const wanted = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 100);
  if (wanted.length === 0) return { ok: true, marked: 0 };
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return { ok: false, marked: 0 };
    const { data, error } = await supabase
      .from("parent_messages")
      .update({ read_at: new Date().toISOString() })
      .in("id", wanted)
      .eq("parent_id", auth.user.id)
      .is("read_at", null)
      .select("id");
    if (error) return { ok: false, marked: 0 };
    return { ok: true, marked: data?.length ?? 0 };
  } catch {
    return { ok: false, marked: 0 };
  }
}
