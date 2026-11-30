-- 2026-11-30, human request: "Skoop here". With live location switched on (an explicit tap),
-- list the places right where you are standing so you can log one without typing.
-- The point is used for this one query and never stored.
set search_path = public, extensions;

create or replace function public.get_places_near(
  p_lat double precision, p_lng double precision,
  p_radius_m int default 250, p_limit int default 12)
returns table (place_id uuid, name text, area_name text, type place_type,
               lat double precision, lng double precision, distance_m double precision,
               been boolean)
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  v_pt geography;
  v_radius int := least(greatest(coalesce(p_radius_m, 250), 25), 1000);
  v_limit int := least(greatest(coalesce(p_limit, 12), 1), 30);
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_input' using errcode = 'P0001', detail = 'point';
  end if;
  v_pt := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  return query
  select p.id, p.name, a.name, p.type, st_y(p.geom::geometry), st_x(p.geom::geometry),
         st_distance(p.geom, v_pt),
         exists (select 1 from public.visits v where v.user_id = auth.uid() and v.place_id = p.id)
    from public.places p
    left join public.areas a on a.id = p.area_id
   where st_dwithin(p.geom, v_pt, v_radius)
     and p.status not in ('merged', 'closed')
   order by st_distance(p.geom, v_pt)
   limit v_limit;
end $$;

revoke all on function public.get_places_near(double precision, double precision, int, int) from public, anon;
grant execute on function public.get_places_near(double precision, double precision, int, int) to authenticated;
