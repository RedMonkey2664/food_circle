import 'server-only';
import { ringFor, type Ring } from '@/lib/domain/rings';
import { createClient } from '@/lib/supabase/server';

/** Each person's story ring (their pick, or the automatic one). Profiles are readable under RLS. */
export async function ringsFor(ids: readonly string[]): Promise<Record<string, Ring>> {
  const unique = [...new Set(ids)].slice(0, 200);
  if (!unique.length) return {};
  const supabase = await createClient();
  // If the column is missing (database not migrated yet), everyone gets their automatic ring.
  const { data } = await supabase.from('profiles').select('id, story_ring').in('id', unique);
  const chosen = new Map((data ?? []).map((r) => [r.id, r.story_ring]));
  return Object.fromEntries(unique.map((id) => [id, ringFor(id, chosen.get(id))]));
}
