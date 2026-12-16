-- Security and performance fixes from the Supabase advisors (2026-12-16).
-- Behaviour of existing access rules is unchanged; only the expression form is.

-- 1. Internal functions should not be callable through the public API.
--    expire_unpaid_bookings and close_past_airport_pickups run from pg_cron as the
--    database owner; handle_new_user is an auth trigger; rls_auto_enable is a helper.
revoke execute on function public.expire_unpaid_bookings() from public, anon, authenticated;
revoke execute on function public.close_past_airport_pickups() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- 2. Fixed search paths on functions that had a mutable one.
alter function public.set_airport_pickup_updated_at() set search_path = public;
alter function public.custom_access_token_hook(event jsonb) set search_path = public;

-- 3. Indexes for foreign keys that were unindexed.
create index if not exists airport_pickups_rate_id_idx on public.airport_pickups (rate_id);
create index if not exists bookings_car_id_idx on public.bookings (car_id);
create index if not exists bookings_profile_id_idx on public.bookings (profile_id);
create index if not exists reviews_car_id_idx on public.reviews (car_id);
create index if not exists reviews_profile_id_idx on public.reviews (profile_id);
create index if not exists tour_requests_customer_id_idx on public.tour_requests (customer_id);
create index if not exists tour_requests_tour_id_idx on public.tour_requests (tour_id);

-- 4. Evaluate auth.uid() once per query instead of once per row.
drop policy if exists "Admins and facilitator can read all bookings" on public.bookings;
create policy "Admins and facilitator can read all bookings" on public.bookings
  for select to authenticated
  using (
    exists (select 1 from public.profiles where profiles.id = (select auth.uid()) and profiles.role = 'super_admin')
    or exists (select 1 from public.profiles where profiles.id = (select auth.uid()) and profiles.role = 'facilitator')
  );

drop policy if exists "Admins and facilitator can update bookings" on public.bookings;
create policy "Admins and facilitator can update bookings" on public.bookings
  for update to authenticated
  using (
    exists (select 1 from public.profiles where profiles.id = (select auth.uid()) and profiles.role = 'super_admin')
    or exists (select 1 from public.profiles where profiles.id = (select auth.uid()) and profiles.role = 'facilitator')
  );

drop policy if exists "Admins can update any profile" on public.profiles;
create policy "Admins can update any profile" on public.profiles
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'super_admin'))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'super_admin'));

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists gallery_events_admin_insert on public.gallery_events;
create policy gallery_events_admin_insert on public.gallery_events
  for insert to public
  with check (exists (select 1 from public.profiles where profiles.id = (select auth.uid()) and profiles.role = 'super_admin'));

drop policy if exists gallery_events_admin_update on public.gallery_events;
create policy gallery_events_admin_update on public.gallery_events
  for update to public
  using (exists (select 1 from public.profiles where profiles.id = (select auth.uid()) and profiles.role = 'super_admin'));

drop policy if exists gallery_events_admin_delete on public.gallery_events;
create policy gallery_events_admin_delete on public.gallery_events
  for delete to public
  using (exists (select 1 from public.profiles where profiles.id = (select auth.uid()) and profiles.role = 'super_admin'));
