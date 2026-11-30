import 'server-only';
import type { VisitTag } from '@/lib/domain/tags';
import { createClient } from '@/lib/supabase/server';

export type { VisitTag } from '@/lib/domain/tags';

/** Friends tagged on these visits (only on visits the viewer can see; never dismissed tags). */
export async function visitTags(visitIds: readonly string[]): Promise<Map<string, VisitTag[]>> {
  const ids = [...new Set(visitIds)].slice(0, 200);
  const out = new Map<string, VisitTag[]>();
  if (ids.length === 0) return out;
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_visit_tags', { p_visits: ids });
  for (const r of data ?? []) {
    const list = out.get(r.visit_id) ?? [];
    list.push({
      userId: r.user_id,
      username: String(r.username),
      displayName: r.display_name,
      avatarUrl: r.avatar_url,
      reposted: r.reposted,
    });
    out.set(r.visit_id, list);
  }
  return out;
}

/** My accepted friends, for the tag picker. */
export async function myFriendsForTagging(
  meId: string,
): Promise<{ id: string; name: string; avatarUrl: string | null }[]> {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from('friendships')
    .select('user_low, user_high')
    .eq('status', 'accepted');
  const ids = (rows ?? []).map((f) => (f.user_low === meId ? f.user_high : f.user_low));
  if (ids.length === 0) return [];
  const { data } = await supabase
    .from('profiles')
    .select('id, display_name, avatar_url')
    .in('id', ids)
    .order('display_name');
  return (data ?? []).map((p) => ({ id: p.id, name: p.display_name, avatarUrl: p.avatar_url }));
}
