-- Reviews: customers review a car after a completed booking; staff approve them first.

alter table public.reviews
  add column if not exists booking_id uuid unique references public.bookings (id) on delete set null,
  add column if not exists status text not null default 'pending',
  add column if not exists author_name text;

alter table public.reviews drop constraint if exists reviews_status_check;
alter table public.reviews add constraint reviews_status_check
  check (status in ('pending', 'approved', 'rejected'));

alter table public.reviews drop constraint if exists reviews_title_length;
alter table public.reviews add constraint reviews_title_length
  check (title is null or char_length(title) <= 120);

alter table public.reviews drop constraint if exists reviews_comment_length;
alter table public.reviews add constraint reviews_comment_length
  check (comment is null or char_length(comment) <= 1500);

alter table public.reviews drop constraint if exists reviews_author_name_length;
alter table public.reviews add constraint reviews_author_name_length
  check (author_name is null or char_length(author_name) <= 80);

create index if not exists reviews_car_approved_idx on public.reviews (car_id) where status = 'approved';
create index if not exists reviews_status_date_idx on public.reviews (status, date desc);

-- Public can read approved reviews only.
create policy "Anyone can read approved reviews" on public.reviews
  for select to anon, authenticated
  using (status = 'approved');

-- Authors can see their own reviews, including pending ones.
create policy "Authors can read own reviews" on public.reviews
  for select to authenticated
  using (profile_id = (select auth.uid()));

-- Staff can see and moderate every review.
create policy "Staff can read all reviews" on public.reviews
  for select to authenticated
  using ((select public.is_staff()));

create policy "Staff can update reviews" on public.reviews
  for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

create policy "Staff can delete reviews" on public.reviews
  for delete to authenticated
  using ((select public.is_staff()));

-- Customers can submit one review per completed booking, always starting as pending.
create policy "Customers can review completed bookings" on public.reviews
  for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and status = 'pending'
    and booking_id is not null
    and exists (
      select 1 from public.bookings b
      where b.id = reviews.booking_id
        and b.profile_id = (select auth.uid())
        and b.car_id = reviews.car_id
        and b.status = 'completed'
    )
  );

-- Keep cars.rating and cars.reviews in step with approved reviews.
create or replace function public.sync_car_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  affected uuid;
begin
  affected := coalesce(new.car_id, old.car_id);
  if affected is null then
    return coalesce(new, old);
  end if;

  update public.cars c
     set rating = coalesce((
           select round(avg(r.rating)::numeric, 1)
           from public.reviews r
           where r.car_id = affected and r.status = 'approved'
         ), 0),
         reviews = (
           select count(*)::int
           from public.reviews r
           where r.car_id = affected and r.status = 'approved'
         )
   where c.id = affected;

  return coalesce(new, old);
end;
$$;

revoke execute on function public.sync_car_rating() from public, anon, authenticated;

drop trigger if exists reviews_sync_car_rating on public.reviews;
create trigger reviews_sync_car_rating
  after insert or update or delete on public.reviews
  for each row execute function public.sync_car_rating();
