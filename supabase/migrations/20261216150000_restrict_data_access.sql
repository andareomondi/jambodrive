-- Restrict data access to owners and staff (approved 2026-12-16).

-- Role helpers. SECURITY DEFINER so they can read profiles without re-entering
-- the profiles policies (which would recurse).
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role in ('super_admin', 'facilitator')
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'super_admin'
  );
$$;

revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.is_super_admin() from public, anon;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_super_admin() to authenticated;

-- 1. Profiles: anyone can no longer read every profile.
drop policy if exists "Enable read access for all users" on public.profiles;

create policy "Users can read own profile" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy "Staff can read all profiles" on public.profiles
  for select to authenticated
  using ((select public.is_staff()));

-- 2. Bookings: customers see only their own; staff see all (existing staff policies).
drop policy if exists "Users can read their own bookings" on public.bookings;

create policy "Users can read their own bookings" on public.bookings
  for select to authenticated
  using (profile_id = (select auth.uid()));

-- 3. Bookings: customers can only book under their own profile. Staff can book for anyone.
drop policy if exists "Users can create their own bookings" on public.bookings;

create policy "Users can create their own bookings" on public.bookings
  for insert to authenticated
  with check (profile_id = (select auth.uid()) or (select public.is_staff()));

-- 4. Cars: only staff can change cars. Public read is unchanged.
drop policy if exists "Authenticated can manage cars" on public.cars;

create policy "Staff can manage cars" on public.cars
  for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

-- 5. Contact messages: only super admins can read them. Anonymous insert is unchanged.
drop policy if exists "Enable read access for all authenticated users" on public.support_requests;

create policy "Super admins can read contact messages" on public.support_requests
  for select to authenticated
  using ((select public.is_super_admin()));
