-- Tagging friends on a visit, and who can see the tags.
begin;
\ir _helpers.psql

select plan(9);

select tests.create_user('tagger') as tagger \gset
select tests.create_user('buddy') as buddy \gset
select tests.create_user('viewer') as viewer \gset
select tests.create_user('outsider') as outsider \gset
select tests.create_user('nope') as nope \gset
update profiles set onboarded_at = now();
select tests.make_friends(:'tagger', :'buddy');
select tests.make_friends(:'tagger', :'viewer');
select tests.make_friends(:'tagger', :'nope');

insert into places (id, name, geom, source, status, type)
values ('00000000-0000-4000-b000-0000000000a7', 'Tag Cafe',
        st_setsrid(st_makepoint(72.83, 18.92), 4326)::geography, 'user', 'confirmed', 'cafe');
insert into visits (id, user_id, place_id, verdict, visibility)
values ('00000000-0000-4000-c000-0000000000a7', :'tagger',
        '00000000-0000-4000-b000-0000000000a7', 'go', 'friends');

-- Only friends can be tagged.
select tests.authenticate_as(:'tagger');
select lives_ok(format($q$insert into visit_companions (visit_id, user_id) values
  ('00000000-0000-4000-c000-0000000000a7', %L), ('00000000-0000-4000-c000-0000000000a7', %L)$q$,
  :'buddy', :'nope'), 'the author tags two friends');
select throws_ok(format($q$insert into visit_companions (visit_id, user_id)
  values ('00000000-0000-4000-c000-0000000000a7', %L)$q$, :'outsider'),
  '42501', null, 'someone who is not a friend cannot be tagged');

-- The tagged friend sees the prompt with the verdict, and dismissing hides their tag.
select tests.authenticate_as(:'buddy');
select is((select verdict::text from get_my_companion_tags()), 'go',
          'the prompt carries the tagger''s verdict');
select tests.authenticate_as(:'nope');
select lives_ok($$select respond_companion_tag('00000000-0000-4000-c000-0000000000a7', false)$$,
                '"Not me" dismisses the tag');

-- A friend who can see the visit sees who is tagged (not the dismissed one).
select tests.authenticate_as(:'viewer');
select is((select count(*)::int from get_visit_tags(array['00000000-0000-4000-c000-0000000000a7'::uuid])),
          1, 'viewers see tags, minus dismissed ones');
select is((select username::text from get_visit_tags(array['00000000-0000-4000-c000-0000000000a7'::uuid])),
          'buddy', 'the right friend is shown');

-- Reposting marks the tag.
select tests.authenticate_as(:'buddy');
select lives_ok($$select respond_companion_tag('00000000-0000-4000-c000-0000000000a7', true)$$,
                'the tagged friend reposts');
select is((select reposted from get_visit_tags(array['00000000-0000-4000-c000-0000000000a7'::uuid])),
          true, 'shown as reposted');

-- Someone who cannot see the visit sees no tags.
select tests.authenticate_as(:'outsider');
select is((select count(*)::int from get_visit_tags(array['00000000-0000-4000-c000-0000000000a7'::uuid])),
          0, 'no tags on a visit you cannot see');

select * from finish();
rollback;
