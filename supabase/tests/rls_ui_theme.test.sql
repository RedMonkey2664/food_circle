-- Moods: defaults, owners change their own, only known values, nobody else can change them.
begin;
\ir _helpers.psql

select plan(5);

select tests.create_user('alice') as alice \gset
select tests.create_user('bob') as bob \gset

select is((select ui_mode || '/' || ui_mood || '/' || ui_day || '/' || ui_night || '/' || ui_size
             from profiles where id = :'alice'),
          'one/original/coffee/chai/normal', 'new users start on the original look');

select tests.authenticate_as(:'alice');
update profiles set ui_mode = 'auto', ui_day = 'kulfi', ui_night = 'dusk', ui_size = 'large'
 where id = :'alice';
select is((select ui_mode || '/' || ui_day || '/' || ui_night || '/' || ui_size from profiles where id = :'alice'),
          'auto/kulfi/dusk/large', 'a user can change their own look');

select throws_ok($$ update profiles set ui_mood = 'neon' where id = auth.uid() $$,
  '23514', null, 'only known moods are accepted');
select throws_ok($$ update profiles set ui_size = 'huge' where id = auth.uid() $$,
  '23514', null, 'only known text sizes are accepted');

select tests.authenticate_as(:'bob');
update profiles set ui_mood = 'kokum' where id = :'alice';
reset role;
select is((select ui_mood from profiles where id = :'alice'), 'original', 'nobody else can change it');

select * from finish();
rollback;
