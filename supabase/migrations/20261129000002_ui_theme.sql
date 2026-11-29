-- Moods (2026-11-29, human request): each user's look. One mood, or "match the time of day"
-- with a day mood and a night mood; plus a larger-text option. Owners change their own; the
-- app reads them only for the signed-in user.
alter table public.profiles
  add column if not exists ui_mode text not null default 'one' check (ui_mode in ('one', 'auto')),
  add column if not exists ui_mood text not null default 'original' check (ui_mood in
    ('original', 'coffee', 'kulfi', 'falooda', 'coconut', 'chai', 'monsoon', 'dusk', 'kokum')),
  add column if not exists ui_day text not null default 'coffee' check (ui_day in
    ('original', 'coffee', 'kulfi', 'falooda', 'coconut', 'chai', 'monsoon', 'dusk', 'kokum')),
  add column if not exists ui_night text not null default 'chai' check (ui_night in
    ('original', 'coffee', 'kulfi', 'falooda', 'coconut', 'chai', 'monsoon', 'dusk', 'kokum')),
  add column if not exists ui_size text not null default 'normal' check (ui_size in ('normal', 'large'));

grant update (ui_mode, ui_mood, ui_day, ui_night, ui_size) on public.profiles to authenticated;
