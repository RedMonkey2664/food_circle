import 'server-only';
import { createClient } from '@/lib/supabase/server';

import type { PlaceLikes } from '@/lib/domain/likes';

export { NO_LIKES, type PlaceLikes } from '@/lib/domain/likes';

export async function placeLikes(placeIds: readonly string[]): Promise<Map<string, PlaceLikes>> {
  const ids = [...new Set(placeIds)].slice(0, 200);
  if (ids.length === 0) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_place_likes', { p_places: ids });
  return new Map(
    (data ?? []).map((r) => [r.place_id, { total: r.total, friends: r.friends, mine: r.mine }]),
  );
}
