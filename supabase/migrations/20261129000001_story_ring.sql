-- Story rings (2026-11-29, human request): each person's ring around their photo is a food
-- (donut, pizza, watermelon...). Null = automatic (picked from the user id in the app).
-- Anyone who can see the profile can see the ring; only the owner can change it.
alter table public.profiles
  add column if not exists story_ring text
  check (story_ring is null or story_ring in
         ('donut', 'pizza', 'watermelon', 'orange', 'cookie', 'sushi', 'kiwi', 'jalebi'));

grant update (story_ring) on public.profiles to authenticated;
