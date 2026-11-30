-- Friends lists (Instagram rules) and JPEG photo paths.
begin;
\ir _helpers.psql

select plan(9);

select tests.create_user('pub') as pub \gset
select tests.create_user('priv', true) as priv \gset
select tests.create_user('pal') as pal \gset
select tests.create_user('fan') as fan \gset
select tests.create_user('stranger') as stranger \gset
select tests.create_user('blocked') as blocked \gset
update profiles set onboarded_at = now();

select tests.make_friends(:'pub', :'pal');
select tests.make_friends(:'pub', :'blocked');
select tests.make_friends(:'priv', :'pal');
select tests.make_follow(:'fan', :'priv');
select tests.make_follow(:'stranger', :'priv', 'pending');
select tests.make_block(:'stranger', :'blocked');

-- Public account: anyone signed in sees the friends.
select tests.authenticate_as(:'stranger');
select is((select count(*)::int from get_friends_of(:'pub')), 1,
  'a public account''s friends are visible to anyone, minus people blocked with the viewer');
select is((select username::text from get_friends_of(:'pub')), 'pal', 'the right friend is listed');

-- Private account: only friends and accepted followers.
select throws_ok(format('select * from get_friends_of(%L)', :'priv'), 'P0001', 'not_allowed',
  'a pending follow request is not enough to see a private account''s friends');
select tests.authenticate_as(:'fan');
select is((select count(*)::int from get_friends_of(:'priv')), 1, 'an accepted follower can see them');
select tests.authenticate_as(:'pal');
select is((select count(*)::int from get_friends_of(:'priv')), 1, 'a friend can see them');
select tests.authenticate_as(:'priv');
select is((select count(*)::int from get_friends_of(:'priv')), 1, 'you can always see your own');

-- Blocks hide the whole list.
select tests.authenticate_as(:'blocked');
select throws_ok(format('select * from get_friends_of(%L)', :'stranger'), 'P0001', null,
  'nothing at all when one of you blocked the other');

select tests.authenticate_anon();
select throws_ok(format('select * from get_friends_of(%L)', :'pub'), '42501', null,
  'signed-out visitors cannot list friends');

-- JPEG photo paths are accepted by the guard (iPhone uploads).
reset role;
insert into places (id, name, geom, source, status, type)
values ('00000000-0000-4000-b000-0000000000aa', 'Guard Cafe',
        st_setsrid(st_makepoint(72.83, 18.92), 4326)::geography, 'user', 'confirmed', 'cafe');
insert into visits (id, user_id, place_id, verdict, visibility)
values ('00000000-0000-4000-c000-0000000000aa', :'pub', '00000000-0000-4000-b000-0000000000aa', 'go', 'private');
select lives_ok(format($q$
  insert into visit_photos (visit_id, kind, storage_path)
  values ('00000000-0000-4000-c000-0000000000aa', 'review',
          %L || '/00000000-0000-4000-c000-0000000000aa/00000000-0000-4000-d000-0000000000aa.jpg')
$q$, :'pub'), 'a .jpg photo path is accepted');

select * from finish();
rollback;
