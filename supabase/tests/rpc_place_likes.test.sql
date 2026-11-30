-- Place likes: double-tap to like, counts with friends shown separately.
begin;
\ir _helpers.psql

select plan(10);

select tests.create_user('liker') as me \gset
select tests.create_user('pal') as pal \gset
select tests.create_user('stranger') as stranger \gset
select tests.create_user('banned') as banned \gset
update profiles set onboarded_at = now();
select tests.make_friends(:'me', :'pal');

insert into places (id, name, geom, source, status, type)
values ('00000000-0000-4000-b000-0000000000e1', 'Liked Cafe',
        st_setsrid(st_makepoint(72.83, 18.92), 4326)::geography, 'user', 'confirmed', 'cafe');

select tests.authenticate_as(:'pal');
select is((select total from set_place_like('00000000-0000-4000-b000-0000000000e1', true)), 1,
          'liking returns the new total');
select tests.authenticate_as(:'stranger');
select is((select total from set_place_like('00000000-0000-4000-b000-0000000000e1', true)), 2,
          'a second person likes it');
select is((select total from set_place_like('00000000-0000-4000-b000-0000000000e1', true)), 2,
          'liking twice counts once');

-- A banned account's like does not count.
reset role;
insert into place_likes (user_id, place_id) values (:'banned', '00000000-0000-4000-b000-0000000000e1');
update profiles set banned_at = now() where id = :'banned';

select tests.authenticate_as(:'me');
select is((select total from get_place_likes(array['00000000-0000-4000-b000-0000000000e1'::uuid])), 2,
          'the total leaves out banned accounts');
select is((select friends from get_place_likes(array['00000000-0000-4000-b000-0000000000e1'::uuid])), 1,
          'friends who like it are counted separately');
select is((select mine from get_place_likes(array['00000000-0000-4000-b000-0000000000e1'::uuid])), false,
          'I have not liked it yet');
select is((select mine from set_place_like('00000000-0000-4000-b000-0000000000e1', true)), true,
          'now I have');
select is((select count(*)::int from place_likes), 1, 'I can read only my own likes');
select is((select total from set_place_like('00000000-0000-4000-b000-0000000000e1', false)), 2,
          'unliking removes mine');

select tests.authenticate_anon();
select throws_ok($$select * from get_place_likes(array['00000000-0000-4000-b000-0000000000e1'::uuid])$$,
                 '42501', null, 'signed-out visitors cannot read like counts');

select * from finish();
rollback;
