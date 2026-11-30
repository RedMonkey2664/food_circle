-- 2026-12-01, human request: "improve the range of near me so that I only get the restaurants
-- near me". With Near me on, Explore lists only places within a chosen distance (1, 2 or 5 km),
-- nearest first, with the same filters as the city view. The point is used for this query only.
set search_path = public, extensions;

create or replace function public.explore_near(
  p_lat double precision, p_lng double precision,
  p_radius_m int default 2000,
  p_types place_type[] default null,
  p_cuisine text default null,
  p_veg boolean default false,
  p_q text default null,
  p_limit int default 24,
  p_offset int default 0)
returns table (place_id uuid, distance_m double precision)
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  v_pt geography;
  v_radius int := least(greatest(coalesce(p_radius_m, 2000), 100), 10000);
  v_q text := nullif(replace(replace(public.normalize_name(left(coalesce(p_q, ''), 60)), '%', ''), '_', ''), '');
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_input' using errcode = 'P0001', detail = 'point';
  end if;
  v_pt := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  return query
  select p.id, st_distance(p.geom, v_pt)
    from public.places p
   where st_dwithin(p.geom, v_pt, v_radius)
     and p.status not in ('merged', 'closed')
     and (p_types is null or cardinality(p_types) = 0 or p.type = any (p_types))
     and (p_cuisine is null or p_cuisine = any (p.cuisine_tags))
     and (not coalesce(p_veg, false) or 'pure_veg' = any (p.diet_flags))
     and (v_q is null or p.name_normalized like '%' || v_q || '%')
   order by st_distance(p.geom, v_pt), p.id
   limit least(greatest(coalesce(p_limit, 24), 1), 60)
  offset least(greatest(coalesce(p_offset, 0), 0), 2000);
end $$;

revoke all on function public.explore_near(double precision, double precision, int, place_type[],
  text, boolean, text, int, int) from public, anon;
grant execute on function public.explore_near(double precision, double precision, int, place_type[],
  text, boolean, text, int, int) to authenticated;
