-- Explore "Near me": only places within the chosen distance, nearest first.
begin;
\ir _helpers.psql

select plan(6);

select tests.create_user('nearby') as me \gset
update profiles set onboarded_at = now();

-- A quiet spot far from the seed data (Pune outskirts).
insert into places (id, name, geom, source, status, type, diet_flags) values
  ('00000000-0000-4000-b000-0000000000f1', 'Zz Close Cafe',
   st_setsrid(st_makepoint(73.70000, 18.40000), 4326)::geography, 'user', 'confirmed', 'cafe', '{pure_veg}'),
  ('00000000-0000-4000-b000-0000000000f2', 'Zz Walk Dhaba',
   st_setsrid(st_makepoint(73.70900, 18.40000), 4326)::geography, 'user', 'confirmed', 'restaurant', '{}'),
  ('00000000-0000-4000-b000-0000000000f3', 'Zz Drive Bakery',
   st_setsrid(st_makepoint(73.73500, 18.40000), 4326)::geography, 'user', 'confirmed', 'bakery', '{}');

select tests.authenticate_as(:'me');
select is((select count(*)::int from explore_near(18.4, 73.7, 2000)), 2,
          'within 2 km: the cafe (0 m) and the dhaba (~950 m), not the bakery (~3.7 km)');
select is((select p.name from explore_near(18.4, 73.7, 2000) e join places p on p.id = e.place_id limit 1),
          'Zz Close Cafe', 'nearest first');
select is((select count(*)::int from explore_near(18.4, 73.7, 5000)), 3, '5 km reaches the bakery');
select is((select count(*)::int from explore_near(18.4, 73.7, 5000, array['bakery']::place_type[])), 1,
          'type filter');
select is((select count(*)::int from explore_near(18.4, 73.7, 5000, null, null, true)), 1,
          'pure veg filter');

select tests.authenticate_anon();
select throws_ok('select * from explore_near(18.4, 73.7)', '42501', null,
                 'signed-out visitors cannot ask');

select * from finish();
rollback;
