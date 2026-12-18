-- Orders hold several products. Each line is stored as an order item.
create table public.shop_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.shop_orders(id) on delete cascade,
  product_id uuid references public.shop_products(id) on delete set null,
  option_id uuid references public.shop_product_options(id) on delete set null,
  product_name text not null,
  option_label text not null,
  quantity integer not null check (quantity between 1 and 10),
  unit_price integer not null check (unit_price >= 0),
  created_at timestamptz not null default now()
);
create index shop_order_items_order_idx on public.shop_order_items (order_id);

alter table public.shop_orders drop column if exists product_id;
alter table public.shop_orders drop column if exists option_id;
alter table public.shop_orders drop column if exists product_name;
alter table public.shop_orders drop column if exists option_label;
alter table public.shop_orders drop column if exists quantity;
alter table public.shop_orders drop column if exists unit_price;
alter table public.shop_orders add column if not exists subtotal integer not null default 0 check (subtotal >= 0);

alter table public.shop_order_items enable row level security;
create policy "Customers and staff read order items" on public.shop_order_items
  for select to authenticated
  using (
    public.is_shop_staff()
    or exists (select 1 from public.shop_orders o where o.id = order_id and o.customer_id = (select auth.uid()))
  );
