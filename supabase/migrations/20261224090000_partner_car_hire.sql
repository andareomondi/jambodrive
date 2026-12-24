-- Partner car hire: people who offer their own cars to Cosmara.
--
-- A partner builds an application in draft (saved as they go), submits it, and an admin
-- approves or rejects it. Nothing a partner enters is rentable until approval: approval
-- creates one public.cars row per submitted car, linked back to the partner.

-- 1. Link approved cars to their partner. Both columns stay null for company-owned cars.
alter table public.cars
  add column if not exists partner_id uuid references public.profiles(id) on delete set null,
  add column if not exists partner_payout_per_day numeric
    check (partner_payout_per_day is null or partner_payout_per_day >= 0);

-- 2. Applications: one row per submission attempt, with the personal details (step 1).
create table if not exists public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'approved', 'rejected')),
  current_step smallint not null default 1 check (current_step between 1 and 3),
  first_name text,
  last_name text,
  date_of_birth date,
  phone text,
  email text,
  car_count smallint check (car_count between 1 and 10),
  agreed_to_review boolean not null default false,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A person has at most one open application (draft or submitted) at a time.
create unique index if not exists partner_applications_one_open
  on public.partner_applications (profile_id)
  where status in ('draft', 'submitted');

-- 3. Car submissions (step 2). Columns mirror public.cars so approval is a straight copy:
--    manufacturer -> cars.name, transmission and fuel use the same enum types as cars.
create table if not exists public.partner_car_submissions (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.partner_applications(id) on delete cascade,
  position smallint not null check (position >= 1),
  manufacturer text,
  model text,
  year integer check (year between 1980 and 2100),
  type text check (type in ('sedan', 'suv', 'coupe', 'hatchback', 'truck')),
  transmission transmission_type,
  fuel fuel_type,
  seats integer check (seats between 1 and 60),
  payout_per_day numeric check (payout_per_day > 0),
  fuel_consumption text,
  features text[] not null default '{}',
  description text,
  images text[] not null default '{}' check (cardinality(images) <= 30),
  approved_car_id uuid references public.cars(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (application_id, position)
);

-- 4. Row-level security.
--    Partners: read and create their own rows; edit only while the application is a draft.
--    Staff: read everything and review. Only super admins approve (see below).
alter table public.partner_applications enable row level security;
alter table public.partner_car_submissions enable row level security;

create policy "Partners read own applications" on public.partner_applications
  for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "Partners start own applications" on public.partner_applications
  for insert to authenticated
  with check (profile_id = (select auth.uid()) and status = 'draft');

create policy "Partners edit own draft application" on public.partner_applications
  for update to authenticated
  using (profile_id = (select auth.uid()) and status = 'draft')
  with check (profile_id = (select auth.uid()) and status in ('draft', 'submitted'));

create policy "Staff read partner applications" on public.partner_applications
  for select to authenticated
  using ((select public.is_staff()));

create policy "Staff update partner applications" on public.partner_applications
  for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

create policy "Partners read own car submissions" on public.partner_car_submissions
  for select to authenticated
  using (exists (
    select 1 from public.partner_applications a
    where a.id = application_id and a.profile_id = (select auth.uid())
  ));

create policy "Partners write car submissions on draft" on public.partner_car_submissions
  for all to authenticated
  using (exists (
    select 1 from public.partner_applications a
    where a.id = application_id and a.profile_id = (select auth.uid()) and a.status = 'draft'
  ))
  with check (exists (
    select 1 from public.partner_applications a
    where a.id = application_id and a.profile_id = (select auth.uid()) and a.status = 'draft'
  ));

create policy "Staff read car submissions" on public.partner_car_submissions
  for select to authenticated
  using ((select public.is_staff()));

-- Partners see bookings made on their own cars (read only, no customer details exposed here).
create policy "Partners read bookings for their cars" on public.bookings
  for select to authenticated
  using (exists (
    select 1 from public.cars c
    where c.id = bookings.car_id and c.partner_id = (select auth.uid())
  ));

-- 5. Submit: checks every requirement in one place, then locks the application.
create or replace function public.submit_partner_application(p_application_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_app public.partner_applications%rowtype;
  v_count integer;
  v_incomplete integer;
begin
  select * into v_app from public.partner_applications where id = p_application_id;
  if not found then
    raise exception 'Application not found.';
  end if;
  if v_app.status <> 'draft' then
    raise exception 'This application has already been submitted.';
  end if;
  if v_app.first_name is null or v_app.last_name is null or v_app.date_of_birth is null
     or v_app.phone is null or v_app.email is null or v_app.car_count is null then
    raise exception 'Complete your personal details first.';
  end if;
  if v_app.date_of_birth > (current_date - interval '18 years')::date then
    raise exception 'You must be 18 or older to offer a car.';
  end if;
  if not v_app.agreed_to_review then
    raise exception 'Tick the box to submit your request for review.';
  end if;

  select count(*) into v_count
  from public.partner_car_submissions where application_id = p_application_id;
  if v_count <> v_app.car_count then
    raise exception 'Add details for all % car(s) before submitting.', v_app.car_count;
  end if;

  select count(*) into v_incomplete
  from public.partner_car_submissions
  where application_id = p_application_id
    and (manufacturer is null or model is null or year is null or type is null
         or transmission is null or fuel is null or seats is null
         or payout_per_day is null or cardinality(images) < 5);
  if v_incomplete > 0 then
    raise exception 'Every car needs its details and at least 5 photos before submitting.';
  end if;

  update public.partner_applications
  set status = 'submitted', submitted_at = now(), updated_at = now()
  where id = p_application_id;
end;
$$;

revoke execute on function public.submit_partner_application(uuid) from public, anon;
grant execute on function public.submit_partner_application(uuid) to authenticated;

-- 6. Review: approval converts each submitted car into a rentable car. Super admins only.
--    p_prices maps a submission id to its rental price (what customers pay per day).
--    Without a price, the partner's payout is used, so set prices before approving.
create or replace function public.review_partner_application(
  p_application_id uuid,
  p_decision text,
  p_prices jsonb default '{}'::jsonb,
  p_notes text default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_app public.partner_applications%rowtype;
  s public.partner_car_submissions%rowtype;
  v_car_id uuid;
  v_price numeric;
  v_created integer := 0;
begin
  if not public.is_super_admin() then
    raise exception 'Only super admins can review partner applications.' using errcode = '42501';
  end if;
  if p_decision not in ('approve', 'reject') then
    raise exception 'Unknown decision: %', p_decision;
  end if;

  select * into v_app from public.partner_applications where id = p_application_id for update;
  if not found then
    raise exception 'Application not found.';
  end if;
  if v_app.status <> 'submitted' then
    raise exception 'Only submitted applications can be reviewed.';
  end if;

  if p_decision = 'approve' then
    for s in
      select * from public.partner_car_submissions
      where application_id = p_application_id order by position
    loop
      v_price := coalesce((p_prices ->> s.id::text)::numeric, s.payout_per_day);
      if v_price is null or v_price <= 0 then
        raise exception 'Set a rental price for car %.', s.position;
      end if;

      insert into public.cars (
        name, model, year, price, image, images, type, seats, transmission, fuel,
        fuel_consumption, features, description, available, chauffeured,
        partner_id, partner_payout_per_day
      ) values (
        s.manufacturer, s.model, s.year, v_price, s.images[1], s.images, s.type, s.seats,
        s.transmission, s.fuel, s.fuel_consumption, s.features, s.description, true, false,
        v_app.profile_id, s.payout_per_day
      )
      returning id into v_car_id;

      update public.partner_car_submissions
      set approved_car_id = v_car_id, updated_at = now()
      where id = s.id;
      v_created := v_created + 1;
    end loop;
  end if;

  update public.partner_applications
  set status = case when p_decision = 'approve' then 'approved' else 'rejected' end,
      reviewed_at = now(),
      reviewed_by = (select auth.uid()),
      review_notes = p_notes,
      updated_at = now()
  where id = p_application_id;

  return v_created;
end;
$$;

revoke execute on function public.review_partner_application(uuid, text, jsonb, text) from public, anon;
grant execute on function public.review_partner_application(uuid, text, jsonb, text) to authenticated;
