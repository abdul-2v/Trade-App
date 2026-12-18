-- Private automotive workspace shared by native and web.
create table public.tradarr_auto_vehicles(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 workspace text not null check(workspace in ('mechanic','customer')),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=16000),
 created_at timestamptz not null default now(),
 unique(id,owner_id,workspace)
);
create index tradarr_auto_vehicles_owner on public.tradarr_auto_vehicles(owner_id,workspace,created_at desc);
create table public.tradarr_auto_records(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 workspace text not null check(workspace in ('mechanic','customer')),
 vehicle_id uuid not null,
 kind text not null check(length(kind) between 1 and 80),
 title text not null check(length(title) between 1 and 200),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=40000),
 attachments jsonb not null default '[]' check(jsonb_typeof(attachments)='array' and jsonb_array_length(attachments)<=8 and octet_length(attachments::text)<=12000),
 created_at timestamptz not null default now(),
 foreign key(vehicle_id,owner_id,workspace) references public.tradarr_auto_vehicles(id,owner_id,workspace) on delete cascade
);
create index tradarr_auto_records_owner on public.tradarr_auto_records(owner_id,workspace,created_at desc);
create index tradarr_auto_records_vehicle on public.tradarr_auto_records(vehicle_id,owner_id,workspace);
create table public.tradarr_auto_reports(
 id uuid primary key default gen_random_uuid(),
 sender_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 job_id uuid not null,
 job_type text not null check(job_type in ('job','urgent')),
 title text not null check(length(title) between 1 and 200),
 body text not null check(length(body) between 1 and 20000),
 created_at timestamptz not null default now(),
 check(sender_id<>recipient_id)
);
create index tradarr_auto_reports_sender on public.tradarr_auto_reports(sender_id,created_at desc);
create index tradarr_auto_reports_recipient on public.tradarr_auto_reports(recipient_id,created_at desc);
alter table public.tradarr_auto_vehicles enable row level security;
alter table public.tradarr_auto_records enable row level security;
alter table public.tradarr_auto_reports enable row level security;
revoke all on public.tradarr_auto_vehicles,public.tradarr_auto_records,public.tradarr_auto_reports from anon,authenticated,public;
grant select,insert,delete on public.tradarr_auto_vehicles,public.tradarr_auto_records to authenticated;
grant update(data) on public.tradarr_auto_vehicles to authenticated;
grant update(data,attachments) on public.tradarr_auto_records to authenticated;
grant select,insert,delete on public.tradarr_auto_reports to authenticated;
create policy auto_vehicle_owner_select on public.tradarr_auto_vehicles for select to authenticated using(owner_id=(select auth.uid()));
create policy auto_vehicle_owner_insert on public.tradarr_auto_vehicles for insert to authenticated with check(owner_id=(select auth.uid()));
create policy auto_vehicle_owner_update on public.tradarr_auto_vehicles for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy auto_vehicle_owner_delete on public.tradarr_auto_vehicles for delete to authenticated using(owner_id=(select auth.uid()));
create policy auto_record_owner_select on public.tradarr_auto_records for select to authenticated using(owner_id=(select auth.uid()));
create policy auto_record_owner_insert on public.tradarr_auto_records for insert to authenticated with check(owner_id=(select auth.uid()));
create policy auto_record_owner_update on public.tradarr_auto_records for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy auto_record_owner_delete on public.tradarr_auto_records for delete to authenticated using(owner_id=(select auth.uid()));
-- Reports are immutable snapshots. Explicit recipients must be the actual other party of an assigned mechanic job.
create policy auto_report_insert on public.tradarr_auto_reports for insert to authenticated with check(
 sender_id=(select auth.uid()) and (
  (job_type='job' and exists(select 1 from public.jobs j where j.id=tradarr_auto_reports.job_id and lower(j.trade)='mechanic' and
    ((j.customer_id=tradarr_auto_reports.sender_id and j.accepted_tradesperson_id=tradarr_auto_reports.recipient_id) or (j.customer_id=tradarr_auto_reports.recipient_id and j.accepted_tradesperson_id=tradarr_auto_reports.sender_id))))
  or (job_type='urgent' and exists(select 1 from public.urgent_requests j where j.id=tradarr_auto_reports.job_id and lower(j.trade)='mechanic' and
    ((j.customer_id=tradarr_auto_reports.sender_id and j.accepted_tradesperson_id=tradarr_auto_reports.recipient_id) or (j.customer_id=tradarr_auto_reports.recipient_id and j.accepted_tradesperson_id=tradarr_auto_reports.sender_id))))
 ));
create policy auto_report_read on public.tradarr_auto_reports for select to authenticated using(sender_id=(select auth.uid()) or (recipient_id=(select auth.uid()) and (
 (job_type='job' and exists(select 1 from public.jobs j where j.id=tradarr_auto_reports.job_id and lower(j.trade)='mechanic' and
 ((j.customer_id=tradarr_auto_reports.sender_id and j.accepted_tradesperson_id=tradarr_auto_reports.recipient_id) or (j.customer_id=tradarr_auto_reports.recipient_id and j.accepted_tradesperson_id=tradarr_auto_reports.sender_id))))
 or (job_type='urgent' and exists(select 1 from public.urgent_requests j where j.id=tradarr_auto_reports.job_id and lower(j.trade)='mechanic' and
 ((j.customer_id=tradarr_auto_reports.sender_id and j.accepted_tradesperson_id=tradarr_auto_reports.recipient_id) or (j.customer_id=tradarr_auto_reports.recipient_id and j.accepted_tradesperson_id=tradarr_auto_reports.sender_id))))
)));
create policy auto_report_delete on public.tradarr_auto_reports for delete to authenticated using(sender_id=(select auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('tradarr-vehicle-files','tradarr-vehicle-files',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']);
create policy auto_file_owner_select on storage.objects for select to authenticated using(bucket_id='tradarr-vehicle-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy auto_file_owner_insert on storage.objects for insert to authenticated with check(bucket_id='tradarr-vehicle-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy auto_file_owner_delete on storage.objects for delete to authenticated using(bucket_id='tradarr-vehicle-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
