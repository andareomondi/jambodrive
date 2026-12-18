-- Shop: Maasai Market products sold made to order, paid upfront through Paystack.
--
-- Roles: staff are super_admin, admin and facilitator (see is_shop_staff).
-- Customers may read live products and their own orders. Orders are created and
-- priced only by server actions (they use the service role), so customers cannot
-- set prices or payment fields from the browser.

-- Staff check used by every write policy below.
create or replace function public.is_shop_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('super_admin', 'facilitator')
  );
$$;

revoke all on function public.is_shop_staff() from public;
grant execute on function public.is_shop_staff() to anon, authenticated;

-- Vendors who make the products.
create table public.shop_vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  story text not null default '' check (char_length(story) <= 2000),
  photo_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shop_products (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.shop_vendors(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 160),
  description text not null default '' check (char_length(description) <= 4000),
  photo_url text,
  lead_time_days integer not null default 7 check (lead_time_days between 1 and 90),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Size or colour options. Each option has its own price in whole shillings (KES).
create table public.shop_product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.shop_products(id) on delete cascade,
  kind text not null check (kind in ('size', 'colour')),
  label text not null check (char_length(label) between 1 and 60),
  price integer not null check (price >= 0),
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index shop_product_options_product_idx on public.shop_product_options (product_id, sort_order);

-- Shop-wide settings: one row only.
create table public.shop_settings (
  id integer primary key default 1 check (id = 1),
  courier_fee integer not null default 500 check (courier_fee >= 0),
  pickup_address text,
  updated_at timestamptz not null default now()
);

insert into public.shop_settings (id) values (1) on conflict (id) do nothing;

-- Orders. Product and option names and the price are copied at purchase, so later
-- edits to a product never change an order that has already been placed.
create table public.shop_orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  product_id uuid references public.shop_products(id) on delete set null,
  option_id uuid references public.shop_product_options(id) on delete set null,
  product_name text not null,
  option_label text not null,
  vendor_name text not null,
  quantity integer not null default 1 check (quantity between 1 and 10),
  unit_price integer not null check (unit_price >= 0),
  delivery_method text not null check (delivery_method in ('pickup', 'courier')),
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  total_amount integer not null check (total_amount >= 0),
  recipient_name text not null check (char_length(recipient_name) between 1 and 120),
  recipient_phone text not null check (char_length(recipient_phone) between 7 and 20),
  delivery_town text,
  delivery_address text,
  lead_time_days integer not null default 7,
  -- Made to order: being_made -> packed -> dispatched -> delivered (delivered also means collected).
  status text not null default 'being_made' check (status in ('being_made', 'packed', 'dispatched', 'delivered')),
  tracking_number text,
  delivered_at timestamptz,
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed')),
  paid_amount integer,
  checkout_request_id text,
  mpesa_receipt_number text,
  mpesa_transaction_date timestamptz,
  payment_failure_reason text,
  -- Returns: faulty items within 7 days of delivery.
  return_requested_at timestamptz,
  return_reason text check (char_length(return_reason) <= 1000),
  return_resolution text check (return_resolution in ('refund', 'exchange', 'declined')),
  return_closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index shop_orders_customer_idx on public.shop_orders (customer_id, created_at desc);
create index shop_orders_status_idx on public.shop_orders (status, payment_status);

-- Status history for staff, so every change to an order is traceable.
create table public.shop_order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.shop_orders(id) on delete cascade,
  event text not null check (char_length(event) <= 200),
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index shop_order_events_order_idx on public.shop_order_events (order_id, created_at);

-- Row-level security -------------------------------------------------------

alter table public.shop_vendors enable row level security;
alter table public.shop_products enable row level security;
alter table public.shop_product_options enable row level security;
alter table public.shop_settings enable row level security;
alter table public.shop_orders enable row level security;
alter table public.shop_order_events enable row level security;

-- Public: active vendors, products and options, and the settings row.
create policy "Anyone can read active vendors" on public.shop_vendors
  for select using (active = true or public.is_shop_staff());
create policy "Staff manage vendors" on public.shop_vendors
  for all using (public.is_shop_staff()) with check (public.is_shop_staff());

create policy "Anyone can read active products" on public.shop_products
  for select using (active = true or public.is_shop_staff());
create policy "Staff manage products" on public.shop_products
  for all using (public.is_shop_staff()) with check (public.is_shop_staff());

create policy "Anyone can read active options" on public.shop_product_options
  for select using (active = true or public.is_shop_staff());
create policy "Staff manage options" on public.shop_product_options
  for all using (public.is_shop_staff()) with check (public.is_shop_staff());

create policy "Anyone can read shop settings" on public.shop_settings
  for select using (true);
create policy "Staff update shop settings" on public.shop_settings
  for update using (public.is_shop_staff()) with check (public.is_shop_staff());

-- Orders: customers read their own; staff read and change all. No customer inserts.
create policy "Customers read own orders" on public.shop_orders
  for select using (customer_id = auth.uid() or public.is_shop_staff());
create policy "Staff manage orders" on public.shop_orders
  for update using (public.is_shop_staff()) with check (public.is_shop_staff());

create policy "Staff read order events" on public.shop_order_events
  for select using (public.is_shop_staff());
create policy "Staff write order events" on public.shop_order_events
  for insert with check (public.is_shop_staff());

-- Product and vendor photos ---------------------------------------------------

insert into storage.buckets (id, name, public)
values ('shop-media', 'shop-media', true)
on conflict (id) do nothing;

create policy "Anyone can view shop photos" on storage.objects
  for select using (bucket_id = 'shop-media');
create policy "Staff upload shop photos" on storage.objects
  for insert with check (bucket_id = 'shop-media' and public.is_shop_staff());
create policy "Staff update shop photos" on storage.objects
  for update using (bucket_id = 'shop-media' and public.is_shop_staff());
create policy "Staff delete shop photos" on storage.objects
  for delete using (bucket_id = 'shop-media' and public.is_shop_staff());
