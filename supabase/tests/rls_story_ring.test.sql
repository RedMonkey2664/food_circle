-- Story ring: owners set their own, others can read it, nobody else can change it,
-- and only the known foods are accepted.
begin;
\ir _helpers.psql

select plan(5);

select tests.create_user('alice') as alice \gset
select tests.create_user('bob') as bob \gset

select tests.authenticate_as(:'alice');
update profiles set story_ring = 'jalebi' where id = :'alice';
select is((select story_ring from profiles where id = :'alice'), 'jalebi', 'a user can set their own ring');

select throws_ok($$ update profiles set story_ring = 'burnt_toast' where id = auth.uid() $$,
  '23514', null, 'only known foods are accepted');

update profiles set story_ring = null where id = :'alice';
select is((select story_ring from profiles where id = :'alice'), null, 'a user can go back to automatic');
update profiles set story_ring = 'pizza' where id = :'alice';

select tests.authenticate_as(:'bob');
select is((select story_ring from profiles where id = :'alice'), 'pizza', 'others can see the ring');
update profiles set story_ring = 'kiwi' where id = :'alice';
reset role;
select is((select story_ring from profiles where id = :'alice'), 'pizza', 'nobody else can change it');

select * from finish();
rollback;
