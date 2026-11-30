import 'server-only';
import type { VerdictCardData } from '@/components/verdict/VerdictCard';
import { withAuthorBadges, withDetails } from '@/lib/data/details';
import { myWantToGoIds } from '@/lib/data/diary';
import { tierFromNumber } from '@/lib/domain/tiers';
import { createClient } from '@/lib/supabase/server';
import { NO_LIKES, placeLikes } from '@/lib/data/likes';
import { visitTags } from '@/lib/data/tags';

/** 'friends', 'following', or one of my groups as 'group:<uuid>' (P3-05). */
export type FeedTab = 'friends' | 'following' | `group:${string}`;
export type FeedPage = { items: VerdictCardData[]; nextCursor: string | null };

const PAGE = 20;

/** Cursor is "<logged_at ISO>_<visit id>" so pages never skip or repeat rows. */
export function parseCursor(raw: string | undefined): { ts: string; id: string } | null {
  if (!raw) return null;
  const i = raw.lastIndexOf('_');
  if (i < 0) return null;
  const ts = raw.slice(0, i);
  const id = raw.slice(i + 1);
  if (Number.isNaN(Date.parse(ts)) || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  return { ts, id };
}

export async function homeFeed(tab: FeedTab, cursorRaw?: string): Promise<FeedPage> {
  const cursor = parseCursor(cursorRaw);
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_home_feed', {
    p_tab: tab,
    p_limit: PAGE + 1,
    ...(cursor ? { p_cursor_ts: cursor.ts, p_cursor_id: cursor.id } : {}),
  });
  const rows = data ?? [];
  const page = rows.slice(0, PAGE);
  const last = page[page.length - 1];
  const items: VerdictCardData[] = page.map((r) => ({
      visitId: r.visit_id,
      verdict: r.verdict,
      onlyForText: r.only_for_text,
      visitedOn: r.visited_on,
      place: { id: r.place_id, name: r.place_name, areaName: r.area_name },
      author: {
        id: r.author_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: r.avatar_url,
      },
      tier: tierFromNumber(r.tier) ?? undefined,
      groupName: tab.startsWith('group:') ? null : r.group_name,
  }));
  const { data: claims } = await supabase.auth.getClaims();
  const meId = claims?.claims?.sub ?? null;
  const [withD, saved, likes, tags] = await Promise.all([
    withDetails(items).then(withAuthorBadges),
    myWantToGoIds(),
    placeLikes(items.flatMap((i) => (i.place ? [i.place.id] : []))),
    visitTags(items.map((i) => i.visitId)),
  ]);
  return {
    items: withD.map((i) => {
      const list = tags.get(i.visitId) ?? [];
      // Was I tagged here? Then the post itself offers Repost (Instagram-style).
      const mine = meId ? list.find((t) => t.userId === meId) : undefined;
      const withTags = {
        ...i,
        tags: list,
        ...(mine ? { myTag: mine.reposted ? ('reposted' as const) : ('pending' as const) } : {}),
      };
      return i.place
        ? {
            ...withTags,
            saved: saved.has(i.place.id),
            likes: likes.get(i.place.id) ?? NO_LIKES,
          }
        : withTags;
    }),
    nextCursor: rows.length > PAGE && last ? `${last.logged_at}_${last.visit_id}` : null,
  };
}
