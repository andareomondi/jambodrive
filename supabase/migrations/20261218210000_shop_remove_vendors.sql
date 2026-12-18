-- Vendors are removed from the shop. Products are listed directly.
alter table public.shop_products drop column if exists vendor_id;
alter table public.shop_orders drop column if exists vendor_name;
drop table if exists public.shop_vendors;
