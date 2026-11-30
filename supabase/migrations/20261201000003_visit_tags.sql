-- 2026-12-01, human request: tag friends on a visit (from the + log screen and when editing)
-- so they can repost it, Instagram-style. Tags reuse visit_companions (only friends can be
-- tagged; the tagged person answers). Two additions:
--  1. Tags are shown on the post ("with Bilal, Priya") to anyone who can see the visit.
--     Before, companions were part of the (now removed) memory layer and private by default.
--     Dismissed tags ("Not me") and people blocked with the viewer are never shown.
--  2. The prompt a tagged friend sees carries the tagger's verdict, so they can repost it.
set search_path = public, extensions;

create or replace function public.get_visit_tags(p_visits uuid[])
returns table (visit_id uuid, user_id uuid, username citext, display_name text,
               avatar_url text, reposted boolean)
language sql stable security definer set search_path = public, extensions as $$
  select c.visit_id, p.id, p.username, p.display_name, p.avatar_url, c.status = 'added'
    from public.visit_companions c
    join public.visits v on v.id = c.visit_id
    join public.profiles p on p.id = c.user_id
   where auth.uid() is not null
     and c.visit_id = any (p_visits[1:200])
     and c.status <> 'dismissed'
     and p.banned_at is null
     and private.can_view_visit(auth.uid(), v.id, v.user_id, v.visibility)
     and (p.id = auth.uid() or not private.is_blocked_between(auth.uid(), p.id))
   order by c.visit_id, p.display_name;
$$;
revoke all on function public.get_visit_tags(uuid[]) from public, anon;
grant execute on function public.get_visit_tags(uuid[]) to authenticated;

-- The prompt now also returns the tagger's verdict (so "Repost" can copy it in one tap).
drop function if exists public.get_my_companion_tags();
create function public.get_my_companion_tags()
returns table (visit_id uuid, place_id uuid, place_name text, visited_on date, by_username text,
               by_display_name text, by_avatar_url text, verdict verdict, only_for_text text)
language sql stable security definer set search_path = public, extensions as $$
  select v.id, p.id, p.name, v.visited_on, pr.username::text, pr.display_name, pr.avatar_url,
         v.verdict, v.only_for_text
  from public.visit_companions c
  join public.visits v on v.id = c.visit_id
  join public.places p on p.id = v.place_id
  join public.profiles pr on pr.id = v.user_id
  where c.user_id = auth.uid() and c.status = 'tagged'
    and not private.is_blocked_between(auth.uid(), v.user_id)
  order by v.visited_on desc
  limit 10;
$$;
revoke all on function public.get_my_companion_tags() from public, anon;
grant execute on function public.get_my_companion_tags() to authenticated;
