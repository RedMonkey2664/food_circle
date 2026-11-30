-- 2026-12-01, human request: double-tap likes a place, and every place shows how many people
-- like it. A like is a lightweight "I like this place"; it is not a verdict, earns no points
-- and never feeds scoring. Counts: the total, with your friends shown separately beside it.
set search_path = public, extensions;

create table public.place_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);
create index place_likes_place_idx on public.place_likes (place_id);

alter table public.place_likes enable row level security;
-- Your own likes only. Other people's likes are visible only as counts (get_place_likes).
create policy place_likes_select_own on public.place_likes for select to authenticated
  using (user_id = auth.uid());
grant select on public.place_likes to authenticated;
-- Writes go through set_place_like (active, non-banned users only).

create or replace function public.set_place_like(p_place uuid, p_like boolean)
returns table (place_id uuid, total int, friends int, mine boolean)
language plpgsql volatile security definer set search_path = public, extensions as $$
declare uid uuid := private.require_active_user();
begin
  if p_place is null or not exists (
    select 1 from public.places p where p.id = p_place and p.status not in ('merged', 'closed')
  ) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if coalesce(p_like, false) then
    insert into public.place_likes (user_id, place_id) values (uid, p_place)
    on conflict do nothing;
  else
    delete from public.place_likes l where l.user_id = uid and l.place_id = p_place;
  end if;
  return query select * from public.get_place_likes(array[p_place]);
end $$;

create or replace function public.get_place_likes(p_places uuid[])
returns table (place_id uuid, total int, friends int, mine boolean)
language sql stable security definer set search_path = public, extensions as $$
  select ids.id,
         count(l.user_id) filter (where pr.banned_at is null)::int,
         count(l.user_id) filter (
           where pr.banned_at is null and l.user_id <> auth.uid()
             and private.are_friends(auth.uid(), l.user_id))::int,
         coalesce(bool_or(l.user_id = auth.uid()), false)
    from unnest(p_places[1:200]) as ids(id)
    left join public.place_likes l on l.place_id = ids.id
    left join public.profiles pr on pr.id = l.user_id
   where auth.uid() is not null
   group by ids.id;
$$;

revoke all on function public.set_place_like(uuid, boolean) from public, anon;
grant execute on function public.set_place_like(uuid, boolean) to authenticated;
revoke all on function public.get_place_likes(uuid[]) from public, anon;
grant execute on function public.get_place_likes(uuid[]) to authenticated;
