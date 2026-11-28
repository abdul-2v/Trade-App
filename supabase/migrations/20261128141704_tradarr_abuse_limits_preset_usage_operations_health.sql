-- Shared owner-only preset usage, bounded write rates and staff operational health.
create table trade_private.tradarr_write_rate (
 user_id uuid not null references auth.users(id) on delete cascade,
 action text not null check(action in ('job','message','report')),
 bucket timestamptz not null,
 hits integer not null check(hits>0),
 primary key(user_id,action,bucket)
);
alter table trade_private.tradarr_write_rate enable row level security;
revoke all on trade_private.tradarr_write_rate from public,anon,authenticated,service_role;
create index tradarr_write_rate_expiry on trade_private.tradarr_write_rate(bucket);

create function trade_private.tradarr_guard_write_rate()
returns trigger language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); k text; cap int; bucket_start timestamptz; n int;
begin
 if uid is null then return new;end if; -- trusted server jobs retain existing checks
 if tg_table_name in ('jobs','urgent_requests') then
  if new.customer_id is distinct from uid then return new;end if;
  k:='job';cap:=12;bucket_start:=date_trunc('hour',now());
  if not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null and u.deleted_at is null) then
   raise exception 'Confirm your email before posting a job.' using errcode='42501';
  end if;
 elsif tg_table_name='messages' then
  if new.sender_id is distinct from uid then return new;end if;
  if new.client_token is not null and exists(select 1 from public.messages m where m.sender_id=uid and m.client_token=new.client_token) then return new;end if;
  k:='message';cap:=75;bucket_start:=to_timestamp(floor(extract(epoch from now())/300)*300);
 elsif tg_table_name='tradarr_safety_reports' then
  if new.reporter_id is distinct from uid then return new;end if;
  k:='report';cap:=20;bucket_start:=date_trunc('hour',now());
 else return new;end if;
 insert into trade_private.tradarr_write_rate(user_id,action,bucket,hits) values(uid,k,bucket_start,1)
 on conflict(user_id,action,bucket) do update set hits=tradarr_write_rate.hits+1 where tradarr_write_rate.hits<cap
 returning hits into n;
 if n is null then raise exception 'Too many requests. Please wait and try again.' using errcode='P0001';end if;
 return new;
end $$;
revoke all on function trade_private.tradarr_guard_write_rate() from public,anon,authenticated,service_role;
create trigger tradarr_rate_jobs before insert on public.jobs for each row execute function trade_private.tradarr_guard_write_rate();
create trigger tradarr_rate_urgent before insert on public.urgent_requests for each row execute function trade_private.tradarr_guard_write_rate();
create trigger tradarr_rate_messages before insert on public.messages for each row execute function trade_private.tradarr_guard_write_rate();
create trigger tradarr_rate_reports before insert on public.tradarr_safety_reports for each row execute function trade_private.tradarr_guard_write_rate();
select cron.schedule('tradarr-prune-write-rate','25 3 * * *','delete from trade_private.tradarr_write_rate where bucket<now()-interval ''7 days''');

create function public.tradarr_use_document_preset(p_id uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then return false;end if;
 update public.trade_document_presets set usage_count=least(1000000,usage_count+1),updated_at=now()
 where id=p_id and owner_id=auth.uid();
 return found;
end $$;
revoke all on function public.tradarr_use_document_preset(uuid) from public,anon;
grant execute on function public.tradarr_use_document_preset(uuid) to authenticated;
create index if not exists tradarr_notification_stable_history on public.tradarr_notifications(recipient_id,created_at desc,id desc);
create index if not exists tradarr_message_stable_history on public.messages(conversation_id,created_at desc,id desc);

create function public.tradarr_admin_operations_health()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not trade_private.tradarr_staff_authorised() then raise exception 'Staff and MFA required' using errcode='42501';end if;
 return jsonb_build_object(
 'jobs_today',(select count(*) from public.jobs where created_at>=now()-interval '24 hours')+(select count(*) from public.urgent_requests where created_at>=now()-interval '24 hours'),
 'messages_today',(select count(*) from public.messages where created_at>=now()-interval '24 hours'),
 'open_reports',(select count(*) from public.tradarr_safety_reports where status in ('open','reviewing')),
 'near_rate_limit_accounts',(select count(distinct user_id) from trade_private.tradarr_write_rate where bucket>=now()-interval '1 hour' and ((action='job' and hits>=10) or (action='message' and hits>=60) or (action='report' and hits>=16))),
 'push_waiting',(select count(*) from public.tradarr_push_outbox where status in ('pending','retry','processing')),
 'push_failed_today',(select count(*) from public.tradarr_push_outbox where status='failed' and created_at>=now()-interval '24 hours'),
 'email_waiting',(select count(*) from trade_private.tradarr_email_outbox where status in ('pending','retry','processing')),
 'email_failed_today',(select count(*) from trade_private.tradarr_email_outbox where status='failed' and created_at>=now()-interval '24 hours'),
 'routes_today',(select coalesce(sum(request_count),0) from public.tradarr_road_route_quota where usage_day=(now() at time zone 'UTC')::date),
 'scheduled_visits',(select count(*) from public.trade_appointments where status='scheduled' and starts_at>=now() and starts_at<now()+interval '24 hours'));
end $$;
revoke all on function public.tradarr_admin_operations_health() from public,anon;
grant execute on function public.tradarr_admin_operations_health() to authenticated;
