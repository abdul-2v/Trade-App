-- Exact customer locations are visible to their owner and currently assigned trades only.
alter policy job_locations_participants_read on public.job_locations
 to authenticated using (
 customer_id=(select auth.uid()) or exists (
 select 1 from public.jobs j where j.id=job_locations.job_id
 and j.accepted_tradesperson_id=(select auth.uid())
 and j.status in ('accepted','en_route','arrived','in_progress')
 ));
alter policy urgent_request_locations_participants_read on public.urgent_request_locations
 to authenticated using (
 customer_id=(select auth.uid()) or exists (
 select 1 from public.urgent_requests r where r.id=urgent_request_locations.request_id
 and r.accepted_tradesperson_id=(select auth.uid())
 and r.status in ('matched','en_route','arrived')
 ));
-- Anonymous callers have no legitimate direct access to private job location tables.
revoke all on table public.job_locations, public.urgent_request_locations from anon;
