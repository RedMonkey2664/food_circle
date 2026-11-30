-- Deleting a visit: only its author can, and everything on it goes with it.
begin;
\ir _helpers.psql

select plan(5);

select tests.create_user('owner') as owner \gset
select tests.create_user('other') as other \gset
update profiles set onboarded_at = now();
select tests.make_friends(:'owner', :'other');

insert into places (id, name, geom, source, status, type)
values ('00000000-0000-4000-b000-0000000000d1', 'Delete Cafe',
        st_setsrid(st_makepoint(72.83, 18.92), 4326)::geography, 'user', 'confirmed', 'cafe');
insert into visits (id, user_id, place_id, verdict, visibility)
values ('00000000-0000-4000-c000-0000000000d1', :'owner',
        '00000000-0000-4000-b000-0000000000d1', 'go', 'friends');
insert into reviews (visit_id, note) values ('00000000-0000-4000-c000-0000000000d1', 'Great chai');
insert into memories (visit_id, private_note) values ('00000000-0000-4000-c000-0000000000d1', 'With Riya');

-- Someone else (even a friend who can see it) cannot delete it.
select tests.authenticate_as(:'other');
delete from visits where id = '00000000-0000-4000-c000-0000000000d1';
reset role;
select is((select count(*)::int from visits where id = '00000000-0000-4000-c000-0000000000d1'), 1,
          'a friend cannot delete your visit');

-- The author can, and the review and memory go with it.
select tests.authenticate_as(:'owner');
delete from visits where id = '00000000-0000-4000-c000-0000000000d1';
reset role;
select is((select count(*)::int from visits where id = '00000000-0000-4000-c000-0000000000d1'), 0,
          'the author can delete their visit');
select is((select count(*)::int from reviews where visit_id = '00000000-0000-4000-c000-0000000000d1'), 0,
          'its review is deleted too');
select is((select count(*)::int from memories where visit_id = '00000000-0000-4000-c000-0000000000d1'), 0,
          'its memory is deleted too');

select tests.authenticate_anon();
select throws_ok($$delete from visits$$, '42501', null, 'signed-out visitors cannot delete visits');

select * from finish();
rollback;
