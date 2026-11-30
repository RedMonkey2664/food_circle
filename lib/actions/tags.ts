'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { z } from 'zod';
import { logVisit } from '@/lib/actions/visits';
import { requireOnboardedUser } from '@/lib/auth';
import { fail, fromDbError, type ActionResult } from '@/lib/domain/errors';
import { pushToUsers } from '@/lib/push';
import { createClient } from '@/lib/supabase/server';

const tagInput = z.object({ visitId: z.uuid(), friendIds: z.array(z.uuid()).max(20) });

/**
 * Tag friends who were with you (2026-12-01): from the + log screen or when editing a visit.
 * Only friends can be tagged (RLS). Newly tagged friends get "Repost?" on their home screen
 * and a push. Tags never give anyone points; reposting logs their own visit.
 */
export async function tagFriends(raw: unknown): Promise<ActionResult<null>> {
  const parsed = tagInput.safeParse(raw);
  if (!parsed.success) return fail('invalid_input');
  const { visitId, friendIds } = parsed.data;
  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from('visit_companions')
    .select('user_id')
    .eq('visit_id', visitId);
  if (readError) return { ok: false, ...fromDbError(readError) };
  const have = new Set((current ?? []).map((c) => c.user_id));
  const want = new Set(friendIds);
  const remove = [...have].filter((id) => !want.has(id));
  const add = [...want].filter((id) => !have.has(id));
  if (remove.length) {
    const r = await supabase
      .from('visit_companions')
      .delete()
      .eq('visit_id', visitId)
      .in('user_id', remove);
    if (r.error) return { ok: false, ...fromDbError(r.error) };
  }
  if (add.length) {
    const r = await supabase
      .from('visit_companions')
      .insert(add.map((user_id) => ({ visit_id: visitId, user_id })));
    if (r.error) return { ok: false, ...fromDbError(r.error) };
    after(async () => {
      const { data: visit } = await supabase
        .from('visits')
        .select('place:places(name), author:profiles(display_name)')
        .eq('id', visitId)
        .maybeSingle();
      await pushToUsers(add, {
        title: `${visit?.author?.display_name ?? 'A friend'} tagged you`,
        body: `At ${visit?.place?.name ?? 'a place'}. Repost it to your log?`,
        url: '/',
        tag: `tag-${visitId}`,
      });
    });
  }
  revalidatePath(`/visit/${visitId}`);
  revalidatePath('/', 'layout');
  return { ok: true, data: null };
}

/**
 * One-tap repost: log the same place, day and verdict as the friend who tagged you, with your
 * usual audience, and mark the tag answered. To say something different, use "My own verdict".
 */
export async function repostTag(raw: unknown): Promise<ActionResult<{ visitId: string }>> {
  const id = z.object({ visitId: z.uuid() }).safeParse(raw);
  if (!id.success) return fail('invalid_input');
  const me = await requireOnboardedUser();
  const supabase = await createClient();
  const { data: tags, error } = await supabase.rpc('get_my_companion_tags');
  if (error) return { ok: false, ...fromDbError(error) };
  const tag = (tags ?? []).find((t) => t.visit_id === id.data.visitId);
  if (!tag) return fail('not_found');
  // Older databases return the tag without the verdict: read it from the visit (visible to the
  // tagged friend whenever they can see the post).
  let verdict = tag.verdict as typeof tag.verdict | undefined;
  let onlyFor = tag.only_for_text as string | null | undefined;
  if (!verdict) {
    const { data: v } = await supabase
      .from('visits')
      .select('verdict, only_for_text')
      .eq('id', tag.visit_id)
      .maybeSingle();
    if (!v) return fail('not_found');
    verdict = v.verdict;
    onlyFor = v.only_for_text;
  }
  const logged = await logVisit({
    placeId: tag.place_id,
    verdict,
    ...(verdict === 'only_for' && onlyFor ? { onlyForText: onlyFor } : {}),
    visibility: me.defaultVisibility,
    visitedOn: tag.visited_on,
  });
  if (!logged.ok) return logged;
  await supabase.rpc('respond_companion_tag', { p_visit: tag.visit_id, p_add: true });
  revalidatePath('/', 'layout');
  return { ok: true, data: { visitId: logged.data.visitId } };
}
