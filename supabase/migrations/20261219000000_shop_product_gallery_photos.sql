-- Extra gallery photos for a product, in display order. The cover stays in photo_url.
alter table public.shop_products add column if not exists photos text[] not null default '{}' check (cardinality(photos) <= 8);
