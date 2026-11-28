-- Prevent a dual-role account from awarding itself a job or leaving its own review.
-- Keep the existing completed-job participant RLS and unique-review constraints.
alter table public.jobs add constraint jobs_no_self_assignment check (accepted_tradesperson_id is null or customer_id <> accepted_tradesperson_id);
alter table public.urgent_requests add constraint urgent_requests_no_self_assignment check (accepted_tradesperson_id is null or customer_id <> accepted_tradesperson_id);
alter table public.job_reviews add constraint job_reviews_no_self_review check (customer_id <> tradesperson_id);
