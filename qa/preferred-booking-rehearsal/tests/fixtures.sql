create role anon;
create role authenticated;
create schema auth;
create schema trade_private;
create function auth.uid() returns uuid language sql stable
as $$ select nullif(current_setting('test.customer_id',true),'')::uuid $$;
grant usage on schema auth, trade_private to anon, authenticated;
create table public.tradesperson_profiles(user_id uuid primary key,primary_trade text);
create table public.trade_availability(user_id uuid primary key,work_area_latitude double precision,work_area_longitude double precision,service_radius_miles numeric);
create table public.jobs(
id uuid primary key,customer_id uuid,trade text,issue text,job_mode text,timing text,
requested_start timestamptz,requested_end timestamptz,latitude double precision,longitude double precision,
location_label text,search_radius_miles numeric,preferred_tradesperson_id uuid,status text,
accepted_tradesperson_id uuid
);
create table public.job_locations(job_id uuid primary key references public.jobs(id),customer_id uuid,latitude double precision,longitude double precision,address_label text);
create table public.job_offers(
job_id uuid references public.jobs(id), tradesperson_id uuid,distance_miles numeric,status text,offered_at timestamptz,responded_at timestamptz,
primary key(job_id,tradesperson_id)
);
create table public.trade_working_hours(tradesperson_id uuid,weekday smallint,enabled boolean,start_local time,end_local time,primary key(tradesperson_id,weekday));
create table public.trade_appointments(id uuid primary key,tradesperson_id uuid,starts_at timestamptz,ends_at timestamptz,status text);
create function trade_private.tradarr_account_suspended(p_id uuid) returns boolean language sql stable
as $$ select p_id='90000000-0000-4000-8000-000000000003' $$;
create function trade_private.tradarr_trade_paused(p_id uuid) returns boolean language sql stable
as $$ select p_id='90000000-0000-4000-8000-000000000004' $$;
create function trade_private.crew_blocked(p_a uuid,p_b uuid) returns boolean language sql stable
as $$ select p_b='90000000-0000-4000-8000-000000000005' $$;
grant select on public.tradesperson_profiles,public.trade_availability to authenticated;
grant select,insert on public.jobs,public.job_locations,public.job_offers to authenticated;
alter table public.jobs enable row level security;
alter table public.job_locations enable row level security;
alter table public.job_offers enable row level security;
create policy jobs_read on public.jobs for select to authenticated using (customer_id=(select auth.uid()));
create policy jobs_insert on public.jobs for insert to authenticated with check (
 customer_id=(select auth.uid()) and accepted_tradesperson_id is null and status in ('posted','offered'));
create policy locations_read on public.job_locations for select to authenticated using (customer_id=(select auth.uid()));
create policy locations_insert on public.job_locations for insert to authenticated with check (
 customer_id=(select auth.uid()) and exists(select 1 from public.jobs j where j.id=job_id and j.customer_id=(select auth.uid())));
create policy offers_insert on public.job_offers for insert to authenticated with check (
 exists(select 1 from public.jobs j where j.id=job_id and j.customer_id=(select auth.uid())));
create function public.qa_injected_offer_failure() returns trigger language plpgsql set search_path='' as $$
begin
 if current_setting('test.reject_offer',true)='yes' then
  raise exception 'Intentional local fixture failure' using errcode='23514';
 end if;
 return new;
end $$;
create trigger qa_injected_offer_failure before insert on public.job_offers for each row execute function public.qa_injected_offer_failure();
alter table public.jobs add column updated_at timestamptz;
alter table public.jobs add column flexible_deadline timestamptz;
alter table public.trade_appointments add column job_id uuid;
alter table public.trade_appointments add column grid_request_id uuid;
create table public.trade_grid_requests(id uuid primary key,customer_id uuid,status text);
create table public.trade_suite_reminders(id uuid primary key,tradesperson_id uuid,status text,due_on date);
create table public.tradarr_notifications(recipient_id uuid,event_key text,kind text,title text,body text,data jsonb,primary key(recipient_id,event_key));
