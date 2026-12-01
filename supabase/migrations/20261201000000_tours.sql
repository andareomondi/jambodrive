create table if not exists public.tours (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  location text not null,
  duration text not null,
  category text not null check (category in ('Safari', 'Day trip', 'Nature', 'Coast')),
  description text not null,
  highlights text[] not null default '{}',
  image_url text not null,
  image_alt text not null,
  color_palette text[] not null default array['#526A50', '#A9A16C', '#E8E2CD'],
  mood text not null default 'Kenya, your way',
  is_featured boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tours_color_palette_length check (cardinality(color_palette) = 3),
  constraint tours_highlights_limit check (cardinality(highlights) <= 8)
);

create table if not exists public.tour_requests (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid references public.tours(id) on delete set null,
  tour_title text not null,
  customer_id uuid references auth.users(id) on delete set null,
  contact_name text not null check (length(contact_name) between 2 and 120),
  contact_email text not null
    check (length(contact_email) <= 254 and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  contact_phone text not null
    check (length(contact_phone) between 9 and 16 and contact_phone ~ '^\+?[0-9]+$'),
  travel_date date not null,
  group_size integer not null check (group_size between 1 and 30),
  customer_notes text check (customer_notes is null or length(customer_notes) <= 1500),
  itinerary_details text,
  admin_notes text,
  final_amount integer check (final_amount is null or final_amount > 0),
  status text not null default 'new'
    check (status in ('new', 'contacted', 'awaiting_payment', 'paid', 'declined', 'cancelled')),
  payment_status text not null default 'not_started'
    check (payment_status in ('not_started', 'pending', 'failed', 'paid')),
  payment_attempts integer not null default 0 check (payment_attempts between 0 and 3),
  checkout_request_id text unique,
  mpesa_receipt_number text,
  mpesa_transaction_date text,
  mpesa_phone text,
  paid_amount numeric(12, 2),
  payment_failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tours_active_sort_idx
  on public.tours (sort_order, title) where is_active;
create index if not exists tour_requests_created_idx
  on public.tour_requests (created_at desc);
create index if not exists tour_requests_payment_idx
  on public.tour_requests (payment_status, created_at)
  where payment_status = 'pending';

alter table public.tours enable row level security;
alter table public.tour_requests enable row level security;

drop policy if exists "Anyone can view active tours" on public.tours;
create policy "Anyone can view active tours"
  on public.tours for select to anon, authenticated
  using (
    is_active
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'super_admin'
    )
  );

drop policy if exists "Admins manage tours" on public.tours;
create policy "Admins manage tours"
  on public.tours for all to authenticated
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'super_admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'super_admin'
    )
  );

drop policy if exists "Public can submit tour requests" on public.tour_requests;
create policy "Public can submit tour requests"
  on public.tour_requests for insert to anon, authenticated
  with check (
    status = 'new'
    and payment_status = 'not_started'
    and payment_attempts = 0
    and customer_id is not distinct from (select auth.uid())
    and itinerary_details is null
    and admin_notes is null
    and final_amount is null
    and checkout_request_id is null
  );

drop policy if exists "Admins manage tour requests" on public.tour_requests;
create policy "Admins manage tour requests"
  on public.tour_requests for all to authenticated
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'super_admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'super_admin'
    )
  );

grant select on public.tours to anon, authenticated;
grant insert, update, delete on public.tours to authenticated;
grant select on public.tour_requests to authenticated;
grant insert (
  id,
  tour_id,
  tour_title,
  customer_id,
  contact_name,
  contact_email,
  contact_phone,
  travel_date,
  group_size,
  customer_notes
) on public.tour_requests to anon, authenticated;
grant update on public.tour_requests to authenticated;

create or replace function public.reserve_tour_payment(
  p_request_id uuid,
  p_phone text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_attempt integer;
begin
  if not exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'super_admin'
  ) then
    raise exception 'Only an administrator can initiate tour payments.';
  end if;

  update public.tour_requests
     set payment_status = 'pending',
         payment_attempts = payment_attempts + 1,
         checkout_request_id = null,
         mpesa_phone = p_phone,
         payment_failure_reason = null,
         updated_at = now()
   where id = p_request_id
     and status = 'awaiting_payment'
     and final_amount is not null
     and payment_attempts < 3
      and payment_status in ('not_started', 'failed')
  returning payment_attempts into next_attempt;

  if next_attempt is null then
    raise exception 'This tour request is not ready for payment or has used all payment attempts.';
  end if;

  return next_attempt;
end;
$$;

revoke all on function public.reserve_tour_payment(uuid, text) from public, anon;
grant execute on function public.reserve_tour_payment(uuid, text) to authenticated;

create or replace function public.set_tours_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tours_set_updated_at on public.tours;
create trigger tours_set_updated_at
  before update on public.tours
  for each row execute function public.set_tours_updated_at();

drop trigger if exists tour_requests_set_updated_at on public.tour_requests;
create trigger tour_requests_set_updated_at
  before update on public.tour_requests
  for each row execute function public.set_tours_updated_at();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tours'
  ) then
    alter publication supabase_realtime add table public.tours;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tour_requests'
  ) then
    alter publication supabase_realtime add table public.tour_requests;
  end if;
end $$;

insert into public.tours (
  slug, title, location, duration, category, description, highlights,
  image_url, image_alt, color_palette, mood, is_featured, sort_order
)
values
  (
    'maasai-mara-first-light', 'Maasai Mara, at first light', 'Maasai Mara', '2–3 days', 'Safari',
    'Trade the city skyline for open plains, golden sunsets and unhurried game-drive days in the Mara.',
    array['Sunrise game drives', 'Open savannah', 'Scenic road journey'],
    '/tours/maasai-mara.jpg', 'Safari vehicle beneath acacia trees on a golden savannah',
    array['#6F7245', '#D6A36B', '#F2E6CF'], 'Savannah gold', true, 1
  ),
  (
    'amboseli-mountain', 'Amboseli & the mountain', 'Amboseli National Park', '1–2 days', 'Safari',
    'Follow the open plains of Amboseli, with the possibility of clear-day views towards Kilimanjaro.',
    array['Elephant country', 'Mountain views', 'Big-sky landscapes'],
    '/tours/amboseli.jpg', 'Lone acacia silhouetted against a warm savannah sunset',
    array['#9B633D', '#D99A57', '#F3D9B3'], 'Acacia sunset', false, 2
  ),
  (
    'naivasha-rift-valley', 'Naivasha & the Rift Valley', 'Lake Naivasha', 'Full day', 'Day trip',
    'Pair a peaceful lakeside escape with dramatic Rift Valley scenery and a little room to roam.',
    array['Fresh-air lake stop', 'Rift Valley viewpoints', 'Flexible pace'],
    '/tours/naivasha.jpg', 'Clear blue lake surrounded by dramatic mountains',
    array['#52786C', '#76AAA0', '#DFE9D9'], 'Lakeside sage', false, 3
  ),
  (
    'nairobi-wildlife-karen', 'Nairobi wildlife & Karen', 'Nairobi National Park', 'Full day', 'Day trip',
    'Make the most of a city stay with a game-drive experience and time for a relaxed Karen-area visit.',
    array['City-edge game drive', 'Karen attractions', 'Easy Nairobi start'],
    '/tours/nairobi.jpg', 'Giraffe standing among leafy trees',
    array['#526A50', '#A9A16C', '#E8E2CD'], 'Garden green', false, 4
  ),
  (
    'samburu-wild-north', 'Samburu, the wild north', 'Samburu National Reserve', '2–3 days', 'Safari',
    'Head north for a change of pace, striking landscapes and a safari shaped around the reserve.',
    array['Northern Kenya', 'Guided game drives', 'Distinctive scenery'],
    '/tours/samburu.jpg', 'Elephant emerging from dense green woodland',
    array['#805945', '#B68558', '#E6D7C2'], 'Earth & forest', false, 5
  ),
  (
    'diani-coast', 'Diani coast, your own pace', 'Diani Beach', '3+ days', 'Coast',
    'Slow things down by the Indian Ocean, with the option to add a nature day or a coastal excursion.',
    array['Indian Ocean shoreline', 'Unhurried beach time', 'Optional day trips'],
    '/tours/diani.jpg', 'Soft evening light over rolling ocean waves',
    array['#3E8582', '#92BDB2', '#E5E8D8'], 'Coastal tide', false, 6
  ),
  (
    'mount-kenya-tea-country', 'Mount Kenya & tea country', 'Central Highlands', 'Full day or overnight', 'Nature',
    'Take the scenic route through highland country, forest foothills and the green landscapes below Mount Kenya.',
    array['Highland viewpoints', 'Forest air', 'Tea-country stops'],
    '/tours/mt-kenya.jpg', 'Snow-capped mountains above a broad forested valley',
    array['#52677B', '#91A79D', '#E2E9E8'], 'Highland mist', false, 7
  )
on conflict (slug) do nothing;
