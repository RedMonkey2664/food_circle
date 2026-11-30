-- 2026-11-30, human requests.
-- 1. iPhone photos: Safari cannot encode WebP from a canvas, so iPhones upload JPEG instead.
--    The photo bucket and the path guard accept .jpg / image/jpeg as well as WebP.
-- 2. Friends lists, Instagram rules: anyone signed in can see a public account's friends;
--    a private account's friends are visible only to its friends and accepted followers.
--    Blocks hide the list (and hide blocked people inside a list) both ways.
set search_path = public, extensions;

-- ---------------------------------------------------------------------------------------
-- 1. JPEG photos
-- ---------------------------------------------------------------------------------------
update storage.buckets
   set allowed_mime_types = array['image/webp', 'image/jpeg']
 where id = 'review-photos';

create or replace function private.visit_photos_guard() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare author uuid;
begin
  select user_id into author from public.visits where id = new.visit_id;
  if new.storage_path !~ ('^' || author::text || '/' || new.visit_id::text || '/[0-9a-f-]{36}\.(webp|jpg)$') then
    raise exception 'invalid_input' using errcode = 'P0001', detail = 'storage_path';
  end if;
  if (select count(*) from public.visit_photos where visit_id = new.visit_id) >= 6 then
    raise exception 'invalid_input' using errcode = 'P0001', detail = 'too_many_photos';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------------------
-- 2. Seeing someone's friends
-- ---------------------------------------------------------------------------------------
create or replace function private.can_see_friends_of(viewer uuid, owner uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select viewer is not null and (
    viewer = owner
    or (
      not private.is_blocked_between(viewer, owner)
      and exists (select 1 from public.profiles p where p.id = owner and p.onboarded_at is not null)
      and (
        not (select p.is_private from public.profiles p where p.id = owner)
        or private.are_friends(viewer, owner)
        or private.is_following(viewer, owner)
      )
    )
  );
$$;

create or replace function public.get_friends_of(p_user uuid)
returns table (id uuid, username citext, display_name text, avatar_url text, is_private boolean)
language plpgsql stable security definer set search_path = public, extensions as $$
declare viewer uuid := auth.uid();
begin
  if viewer is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not private.can_see_friends_of(viewer, p_user) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  return query
  select p.id, p.username, p.display_name, p.avatar_url, p.is_private
    from public.friendships f
    join public.profiles p
      on p.id = case when f.user_low = p_user then f.user_high else f.user_low end
   where f.status = 'accepted'
     and (f.user_low = p_user or f.user_high = p_user)
     and p.onboarded_at is not null
     and p.banned_at is null
     and (p.id = viewer or not private.is_blocked_between(viewer, p.id))
   order by p.display_name;
end $$;

revoke all on function public.get_friends_of(uuid) from public, anon;
grant execute on function public.get_friends_of(uuid) to authenticated;
revoke all on function private.can_see_friends_of(uuid, uuid) from public, anon;
grant execute on function private.can_see_friends_of(uuid, uuid) to authenticated;
