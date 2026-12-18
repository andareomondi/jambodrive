alter table public.shop_products add column if not exists category text check (category is null or char_length(category) between 1 and 60);
create index if not exists shop_products_category_idx on public.shop_products (category);
