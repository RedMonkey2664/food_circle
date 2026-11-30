import 'server-only';
import { peopleById, type Person } from '@/lib/data/social';
import { createClient } from '@/lib/supabase/server';

/** Friend and follow requests waiting for me (the home screen's heart, like Instagram's). */
export type WaitingRequests = { count: number; latest: Person | null; tags: number };

export async function waitingRequests(meId: string): Promise<WaitingRequests> {
  const supabase = await createClient();
  // RLS returns only rows I am part of.
  const [f, fo, tags] = await Promise.all([
    supabase
      .from('friendships')
      .select('requested_by, created_at')
      .eq('status', 'pending')
      .neq('requested_by', meId),
    supabase
      .from('follows')
      .select('follower_id, created_at')
      .eq('status', 'pending')
      .eq('following_id', meId),
    // Friends who tagged me and are waiting for a repost count too.
    supabase.rpc('get_my_companion_tags'),
  ]);
  const waiting = [
    ...(f.data ?? []).map((r) => ({ id: r.requested_by, at: r.created_at })),
    ...(fo.data ?? []).map((r) => ({ id: r.follower_id, at: r.created_at })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));
  const first = waiting[0];
  const latest = first ? ((await peopleById([first.id])).get(first.id) ?? null) : null;
  return { count: waiting.length, latest, tags: (tags.data ?? []).length };
}
