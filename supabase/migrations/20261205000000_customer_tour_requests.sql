-- Customers can read their own tour requests. The function returns only the
-- columns a customer should see: admin_notes stays private to administrators.
-- It runs with the caller's identity (auth.uid()), so it only returns the
-- caller's own rows.
create or replace function public.get_my_tour_requests()
returns table (
  id uuid,
  tour_id uuid,
  tour_title text,
  contact_name text,
  travel_date date,
  group_size integer,
  customer_notes text,
  itinerary_details text,
  final_amount integer,
  status text,
  payment_status text,
  payment_attempts integer,
  paid_amount numeric,
  payment_failure_reason text,
  mpesa_phone text,
  mpesa_receipt_number text,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    tr.id,
    tr.tour_id,
    tr.tour_title,
    tr.contact_name,
    tr.travel_date,
    tr.group_size,
    tr.customer_notes,
    tr.itinerary_details,
    tr.final_amount,
    tr.status,
    tr.payment_status,
    tr.payment_attempts,
    tr.paid_amount,
    tr.payment_failure_reason,
    tr.mpesa_phone,
    tr.mpesa_receipt_number,
    tr.created_at,
    tr.updated_at
  from public.tour_requests tr
  where tr.customer_id = (select auth.uid())
  order by tr.created_at desc;
$$;

revoke all on function public.get_my_tour_requests() from public, anon;
grant execute on function public.get_my_tour_requests() to authenticated;
