-- "Skoop here": places around a live location.
begin;
\ir _helpers.psql

select plan(6);

select tests.create_user('walker') as walker \gset
update profiles set onboarded_at = now();

insert into places (id, name, geom, source, status, type) values
  ('00000000-0000-4000-b000-0000000000c1', 'Right Here Cafe',
   st_setsrid(st_makepoint(72.83000, 18.92000), 4326)::geography, 'user', 'confirmed', 'cafe'),
  ('00000000-0000-4000-b000-0000000000c2', 'Next Door Stall',
   st_setsrid(st_makepoint(72.83100, 18.92000), 4326)::geography, 'user', 'confirmed', 'street_stall'),
  ('00000000-0000-4000-b000-0000000000c3', 'Far Away Dhaba',
   st_setsrid(st_makepoint(72.86000, 18.92000), 4326)::geography, 'user', 'confirmed', 'restaurant'),
  ('00000000-0000-4000-b000-0000000000c4', 'Closed Corner',
   st_setsrid(st_makepoint(72.83010, 18.92000), 4326)::geography, 'user', 'closed', 'cafe');
insert into visits (user_id, place_id, verdict, visibility)
values (:'walker', '00000000-0000-4000-b000-0000000000c2', 'go', 'private');

select tests.authenticate_as(:'walker');
select is((select count(*)::int from get_places_near(18.92, 72.83, 250, 12)
            where name in ('Right Here Cafe', 'Next Door Stall', 'Far Away Dhaba', 'Closed Corner')),
          2, 'only open places within the radius');
select is((select name from get_places_near(18.92, 72.83, 250, 12) limit 1), 'Right Here Cafe',
          'nearest first');
select is((select been from get_places_near(18.92, 72.83, 250, 12) where name = 'Next Door Stall'),
          true, 'places you have been are marked');
select is((select count(*)::int from get_places_near(18.92, 72.83, 50000, 12)
            where name = 'Far Away Dhaba'), 0, 'the radius is capped at 1 km (that one is ~3 km away)');
select throws_ok('select * from get_places_near(null, 72.83)', 'P0001', 'invalid_input',
                 'a point is required');

select tests.authenticate_anon();
select throws_ok('select * from get_places_near(18.92, 72.83)', '42501', null,
                 'signed-out visitors cannot ask');

select * from finish();
rollback;
