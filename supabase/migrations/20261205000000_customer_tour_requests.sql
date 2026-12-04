-- Customers can read their own tour requests. The dashboard query names its
-- columns explicitly and leaves out admin_notes, so internal notes are not shown.
drop policy if exists "Customers view own tour requests" on public.tour_requests;
create policy "Customers view own tour requests"
  on public.tour_requests for select to authenticated
  using (customer_id = (select auth.uid()));
