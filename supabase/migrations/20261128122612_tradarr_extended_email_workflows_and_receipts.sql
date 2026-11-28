-- Extend email-only workflows without inventing new mobile push notification kinds.
alter table trade_private.tradarr_email_outbox alter column notification_id drop not null;
alter table trade_private.tradarr_email_outbox add column source_key text, add column source_id uuid, add column delivery_status text, add column delivery_at timestamptz;
alter table trade_private.tradarr_email_outbox add constraint tradarr_email_source_check check(notification_id is not null or source_key is not null);
create unique index tradarr_email_source_unique on trade_private.tradarr_email_outbox(recipient_id,source_key) where source_key is not null;
create unique index tradarr_email_provider_unique on trade_private.tradarr_email_outbox(provider_id) where provider_id is not null;
create table trade_private.tradarr_email_delivery_events(
 event_id text primary key check(length(event_id) between 1 and 200),
 provider_id text not null check(length(provider_id) between 1 and 100),
 event_type text not null check(event_type in ('email.sent','email.delivered','email.delivery_delayed','email.bounced','email.complained','email.failed','email.suppressed')),
 event_at timestamptz not null, received_at timestamptz not null default now()
);
alter table trade_private.tradarr_email_delivery_events enable row level security;
revoke all on trade_private.tradarr_email_delivery_events from public,anon,authenticated,service_role;
create index tradarr_email_delivery_provider on trade_private.tradarr_email_delivery_events(provider_id,event_at);

create or replace function trade_private.tradarr_email_allowed(p_user uuid,p_kind text)
returns boolean language sql stable security definer set search_path='' as $$
 select case
 when p_kind in ('support_update','verification_update','admin_notice','welcome','support_ack','deletion_requested','deletion_review','deletion_ready','deletion_declined','subscription_started','subscription_renewed','subscription_cancelled','subscription_expired','subscription_reminder') then true
 when p_kind in ('appointment','appointment_change','appointment_reminder') then coalesce(p.booking_updates,true)
 when p_kind in ('job_accepted','job_status','crew_update','scope_change','handover') then coalesce(p.job_updates,true)
 when p_kind in ('quote_update','invoice_update','invoice_paid','payment_recorded','invoice_overdue') then coalesce(p.document_updates,true)
 when p_kind='message' then coalesce(p.message_reminders,false)
 when p_kind in ('job_offer','route_match') then coalesce(p.opportunity_updates,false)
 else false end
 from (select 1) seed left join public.tradarr_email_preferences p on p.user_id=p_user
$$;
revoke all on function trade_private.tradarr_email_allowed(uuid,text) from public,anon,authenticated,service_role;
create function trade_private.tradarr_queue_email_event(p_user uuid,p_kind text,p_key text,p_source uuid default null)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_user is null or not exists(select 1 from trade_private.tradarr_email_control where enabled) then return;end if;
 if not trade_private.tradarr_email_allowed(p_user,p_kind) then return;end if;
 insert into trade_private.tradarr_email_outbox(recipient_id,kind,source_key,source_id) values(p_user,p_kind,p_key,p_source) on conflict do nothing;
exception when others then raise warning 'Email event not queued (SQLSTATE %)',sqlstate;
end $$;
revoke all on function trade_private.tradarr_queue_email_event(uuid,text,text,uuid) from public,anon,authenticated,service_role;

create or replace function trade_private.tradarr_enqueue_email()
returns trigger language plpgsql security definer set search_path='' as $$
declare bucket text; delay_time interval:=interval '0'; k text:=new.kind;
begin
 if not exists(select 1 from trade_private.tradarr_email_control where enabled) then return null;end if;
 if new.kind='invoice_update' and new.event_key like 'invoice-status:%:paid' then k:='invoice_paid';end if;
 if not trade_private.tradarr_email_allowed(new.recipient_id,k) then return null;end if;
 if k='message' then bucket:='message:'||floor(extract(epoch from new.created_at)/1800)::bigint;delay_time:=interval '15 minutes';
 elsif k in ('job_offer','route_match') then bucket:=k||':'||floor(extract(epoch from new.created_at)/900)::bigint;end if;
 insert into trade_private.tradarr_email_outbox(notification_id,recipient_id,kind,dedupe_bucket,next_attempt_at)
 values(new.id,new.recipient_id,k,bucket,now()+delay_time) on conflict do nothing;
 return null;
exception when others then raise warning 'Tradarr email enqueue failed (SQLSTATE %)',sqlstate;return null;
end $$;
revoke all on function trade_private.tradarr_enqueue_email() from public,anon,authenticated,service_role;

-- A welcome is sent only after confirmation, once per account, not for an unverified signup.
create function trade_private.tradarr_welcome_email()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.email_confirmed_at is null or new.email is null then return null;end if;
 if tg_op='UPDATE' then if old.email_confirmed_at is not null then return null;end if;end if;
 perform trade_private.tradarr_queue_email_event(new.id,'welcome','welcome:'||new.id,new.id);
 return null;
exception when others then raise warning 'Welcome enqueue failed (SQLSTATE %)',sqlstate;return null;
end $$;
revoke all on function trade_private.tradarr_welcome_email() from public,anon,authenticated,service_role;
create trigger tradarr_email_welcome after insert or update of email_confirmed_at on auth.users for each row execute function trade_private.tradarr_welcome_email();

create function trade_private.tradarr_business_email_events()
returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid;k text;eventkey text;inv record;
begin
 if not exists(select 1 from trade_private.tradarr_email_control where enabled) then return null;end if;
 if tg_table_name='support_requests' and tg_op='INSERT' then
  recipient:=new.submitted_by;k:='support_ack';eventkey:='support-ack:'||new.id;
 elsif tg_table_name='tradarr_account_deletion_requests' then
  recipient:=new.user_id;
  if tg_op='UPDATE' then if old.status is not distinct from new.status then return null;end if;end if;
  k:=case new.status when 'requested' then 'deletion_requested' when 'reviewing' then 'deletion_review' when 'ready_for_deletion' then 'deletion_ready' when 'declined' then 'deletion_declined' else null end;
  eventkey:='deletion:'||new.id||':'||new.status;
 elsif tg_table_name='tradarr_scope_changes' then
  if tg_op='UPDATE' then if old.status is not distinct from new.status then return null;end if;end if;
  recipient:=case when new.status in ('pending','withdrawn') then new.customer_id else new.tradesperson_id end;
  k:='scope_change';eventkey:='scope:'||new.id||':'||new.status;
 elsif tg_table_name='tradarr_job_handovers' then
  if tg_op='UPDATE' then if old.status is not distinct from new.status then return null;end if;end if;
  recipient:=case when new.status='awaiting_customer' then new.customer_id else new.tradesperson_id end;
  k:='handover';eventkey:='handover:'||new.id||':'||new.status;
 elsif tg_table_name='trade_invoice_payments' and tg_op='INSERT' then
  select i.* into inv from public.trade_invoices i where i.id=new.invoice_id and i.tradesperson_id=new.tradesperson_id;
  if not found then return null;end if;
  -- Manual payment records are not bank-confirmed receipts. No arbitrary external email addresses.
  perform trade_private.tradarr_queue_email_event(inv.tradesperson_id,'payment_recorded','payment:'||new.id||':trader',inv.id);
  if inv.source='app' and inv.status='sent' and inv.total>(select coalesce(sum(p.amount),0) from public.trade_invoice_payments p where p.invoice_id=inv.id) then
   if inv.app_job_id is not null then select j.customer_id into recipient from public.jobs j where j.id=inv.app_job_id and j.accepted_tradesperson_id=inv.tradesperson_id;
   elsif inv.urgent_request_id is not null then select r.customer_id into recipient from public.urgent_requests r where r.id=inv.urgent_request_id and r.accepted_tradesperson_id=inv.tradesperson_id;end if;
   perform trade_private.tradarr_queue_email_event(recipient,'payment_recorded','payment:'||new.id||':customer',inv.id);
  end if;
  return null;
 end if;
 if k is not null then perform trade_private.tradarr_queue_email_event(recipient,k,eventkey,new.id);end if;
 return null;
exception when others then raise warning 'Business email event unavailable (SQLSTATE %)',sqlstate;return null;
end $$;
revoke all on function trade_private.tradarr_business_email_events() from public,anon,authenticated,service_role;
create trigger tradarr_email_support_ack after insert on public.support_requests for each row execute function trade_private.tradarr_business_email_events();
create trigger tradarr_email_deletion after insert or update of status on public.tradarr_account_deletion_requests for each row execute function trade_private.tradarr_business_email_events();
create trigger tradarr_email_scope after insert or update of status on public.tradarr_scope_changes for each row execute function trade_private.tradarr_business_email_events();
create trigger tradarr_email_handover after insert or update of status on public.tradarr_job_handovers for each row execute function trade_private.tradarr_business_email_events();
create trigger tradarr_email_payment after insert on public.trade_invoice_payments for each row execute function trade_private.tradarr_business_email_events();

-- Only effective changes to store-backed membership state, never client checkout clicks.
create function trade_private.tradarr_subscription_email()
returns trigger language plpgsql security definer set search_path='' as $$
declare k text;
begin
 if new.provider not in ('apple','google','web') or new.last_verified_at is null or not exists(
 select 1 from public.tradarr_membership_provider_records r where r.user_id=new.user_id and r.provider=new.provider) then return null;end if;
 if tg_op='UPDATE' then
  if row(old.status,old.valid_until,old.tier) is not distinct from row(new.status,new.valid_until,new.tier) then return null;end if;
  if new.status='active' and old.status='active' and new.valid_until>old.valid_until then k:='subscription_renewed';end if;
 end if;
 k:=coalesce(k,case new.status when 'active' then 'subscription_started' when 'cancelled' then 'subscription_cancelled' when 'expired' then 'subscription_expired' else null end);
 if k is not null then perform trade_private.tradarr_queue_email_event(new.user_id,k,'membership:'||new.user_id||':'||new.provider||':'||new.status||':'||coalesce(extract(epoch from new.valid_until)::bigint::text,'none'),new.user_id);end if;
 return null;
exception when others then raise warning 'Subscription email unavailable (SQLSTATE %)',sqlstate;return null;
end $$;
revoke all on function trade_private.tradarr_subscription_email() from public,anon,authenticated,service_role;
create trigger tradarr_email_subscription after insert or update of status,valid_until,tier on public.tradarr_memberships for each row execute function trade_private.tradarr_subscription_email();

create function trade_private.tradarr_email_daily()
returns void language plpgsql security definer set search_path='' as $$
declare r record; today date:=(now() at time zone 'Europe/London')::date;
begin
 if not exists(select 1 from trade_private.tradarr_email_control where enabled) then return;end if;
 -- Only app-linked invoices with confirmed job relationship and an outstanding balance.
 for r in select i.id,i.tradesperson_id,i.due_date,today-i.due_date as days_overdue,
 coalesce(j.customer_id,u.customer_id) as customer_id
 from public.trade_invoices i
 left join public.jobs j on j.id=i.app_job_id and j.accepted_tradesperson_id=i.tradesperson_id
 left join public.urgent_requests u on u.id=i.urgent_request_id and u.accepted_tradesperson_id=i.tradesperson_id
 where i.source='app' and i.status='sent' and today-i.due_date in (1,7,14)
 and coalesce(j.customer_id,u.customer_id) is not null
 and i.total>(select coalesce(sum(p.amount),0) from public.trade_invoice_payments p where p.invoice_id=i.id)
 loop
  perform trade_private.tradarr_queue_email_event(r.customer_id,'invoice_overdue','overdue:'||r.id||':'||r.due_date||':'||r.days_overdue,r.id);
 end loop;
 for r in select m.user_id,m.valid_until,m.provider from public.tradarr_memberships m
 where m.status='active' and m.provider in ('apple','google','web') and m.last_verified_at is not null
 and (m.valid_until at time zone 'Europe/London')::date=today+3
 and exists(select 1 from public.tradarr_membership_provider_records p where p.user_id=m.user_id and p.provider=m.provider)
 loop perform trade_private.tradarr_queue_email_event(r.user_id,'subscription_reminder','renewal-reminder:'||r.user_id||':'||extract(epoch from r.valid_until)::bigint,r.user_id);end loop;
end $$;
revoke all on function trade_private.tradarr_email_daily() from public,anon,authenticated,service_role;
select cron.schedule('tradarr-email-daily','15 9 * * *','select trade_private.tradarr_email_daily()');

-- Recheck outstanding invoice at send time and prevent stale/expired reminders.
create or replace function public.tradarr_claim_email_batch(p_limit int default 5)
returns table(outbox_id uuid,claim_token uuid,recipient_email text,event_kind text,attempt_number int)
language plpgsql security definer set search_path='' as $$
begin
 if current_setting('role',true) is distinct from 'service_role' then raise exception 'Service only' using errcode='42501';end if;
 if not exists(select 1 from trade_private.tradarr_email_control where enabled) then return;end if;
 update trade_private.tradarr_email_outbox o set status='failed',settled_at=now(),last_code='retry_window_closed',lease_token=null,lease_until=null
 where (o.status in ('pending','retry') or (o.status='processing' and o.lease_until<=now()))
 and (o.attempts>=6 or o.created_at<now()-interval '12 hours');
 update trade_private.tradarr_email_outbox o set status='skipped',settled_at=now(),last_code='recipient_or_preference',lease_token=null,lease_until=null
 from auth.users u where o.recipient_id=u.id
 and (o.status in ('pending','retry') or (o.status='processing' and o.lease_until<=now()))
 and (u.email is null or u.email_confirmed_at is null or u.deleted_at is not null
 or (o.recipient_fingerprint is not null and o.recipient_fingerprint<>md5(lower(u.email)))
 or not trade_private.tradarr_email_allowed(o.recipient_id,o.kind)
 or exists(select 1 from trade_private.tradarr_email_suppression x where x.recipient_id=o.recipient_id)
 or (o.kind in ('message','job_offer','route_match') and exists(select 1 from public.tradarr_notifications n where n.id=o.notification_id and n.read_at is not null))
 or (o.kind='appointment_reminder' and o.created_at<now()-interval '30 minutes')
 or (o.kind='invoice_overdue' and not exists(select 1 from public.trade_invoices i where i.id=o.source_id and i.status='sent' and i.due_date<(now() at time zone 'Europe/London')::date and i.total>(select coalesce(sum(p.amount),0) from public.trade_invoice_payments p where p.invoice_id=i.id)))
 or (o.kind='subscription_reminder' and not exists(select 1 from public.tradarr_memberships m where m.user_id=o.recipient_id and m.status='active' and m.valid_until>now() and o.source_key='renewal-reminder:'||m.user_id||':'||extract(epoch from m.valid_until)::bigint)));
 return query with ready as (
 select o.id from trade_private.tradarr_email_outbox o
 where ((o.status in ('pending','retry') and o.next_attempt_at<=now()) or (o.status='processing' and o.lease_until<=now()))
 and o.attempts<6 and o.created_at>=now()-interval '12 hours'
 order by o.next_attempt_at,o.id limit greatest(1,least(coalesce(p_limit,5),5)) for update skip locked
 ),claimed as (
 update trade_private.tradarr_email_outbox o set status='processing',attempts=o.attempts+1,
 lease_token=gen_random_uuid(),lease_until=now()+interval '10 minutes',first_attempt_at=coalesce(o.first_attempt_at,now()),recipient_fingerprint=md5(lower(u.email))
 from ready r,auth.users u where o.id=r.id and u.id=o.recipient_id returning o.id,o.lease_token,u.email,o.kind,o.attempts
 ) select c.id,c.lease_token,c.email::text,c.kind,c.attempts from claimed c;
end $$;
revoke all on function public.tradarr_claim_email_batch(int) from public,anon,authenticated;
grant execute on function public.tradarr_claim_email_batch(int) to service_role;

-- Reconcile receipts in either order (provider webhook may arrive before the send settles).
create function trade_private.tradarr_reconcile_email(p_provider text)
returns void language plpgsql security definer set search_path='' as $$
declare e record;o record;
begin
 select * into o from trade_private.tradarr_email_outbox where provider_id=p_provider for update;
 if not found then return;end if;
 select event_type,event_at into e from trade_private.tradarr_email_delivery_events where provider_id=p_provider
 order by case event_type when 'email.complained' then 7 when 'email.bounced' then 6 when 'email.suppressed' then 5 when 'email.failed' then 4 when 'email.delivered' then 3 when 'email.delivery_delayed' then 2 else 1 end desc,event_at desc limit 1;
 if not found then return;end if;
 update trade_private.tradarr_email_outbox set delivery_status=e.event_type,delivery_at=e.event_at where id=o.id;
 if e.event_type in ('email.bounced','email.complained','email.suppressed') then
  insert into trade_private.tradarr_email_suppression(recipient_id,reason) values(o.recipient_id,case when e.event_type='email.complained' then 'complaint' when e.event_type='email.bounced' then 'bounce' else 'operator' end)
  on conflict(recipient_id) do update set reason=case when tradarr_email_suppression.reason='complaint' then 'complaint' else excluded.reason end;
 end if;
end $$;
revoke all on function trade_private.tradarr_reconcile_email(text) from public,anon,authenticated,service_role;
create function trade_private.tradarr_reconcile_email_trigger()
returns trigger language plpgsql security definer set search_path='' as $$
begin if new.provider_id is not null and new.provider_id is distinct from old.provider_id then perform trade_private.tradarr_reconcile_email(new.provider_id);end if;return null;end $$;
revoke all on function trade_private.tradarr_reconcile_email_trigger() from public,anon,authenticated,service_role;
create trigger tradarr_email_reconcile_after_send after update of provider_id on trade_private.tradarr_email_outbox for each row execute function trade_private.tradarr_reconcile_email_trigger();

create function public.tradarr_record_email_receipt(p_event_id text,p_provider_id text,p_event_type text,p_event_at timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if current_setting('role',true) is distinct from 'service_role' then raise exception 'Service only' using errcode='42501';end if;
 if p_event_at is null or p_event_at>now()+interval '10 minutes' or p_event_at<now()-interval '30 days' then raise exception 'Invalid receipt timestamp';end if;
 insert into trade_private.tradarr_email_delivery_events(event_id,provider_id,event_type,event_at) values(p_event_id,p_provider_id,p_event_type,p_event_at) on conflict(event_id) do nothing;
 perform trade_private.tradarr_reconcile_email(p_provider_id);
 return true;
end $$;
revoke all on function public.tradarr_record_email_receipt(text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.tradarr_record_email_receipt(text,text,text,timestamptz) to service_role;

create function public.tradarr_admin_email_health()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not trade_private.tradarr_staff_authorised() then raise exception 'Staff and MFA required' using errcode='42501';end if;
 return jsonb_build_object('enabled',(select enabled from trade_private.tradarr_email_control),
 'queue',(select coalesce(jsonb_object_agg(status,n),'{}') from (select status,count(*) n from trade_private.tradarr_email_outbox where created_at>=now()-interval '30 days' group by status) s),
 'delivery',(select coalesce(jsonb_object_agg(delivery_status,n),'{}') from (select delivery_status,count(*) n from trade_private.tradarr_email_outbox where delivery_status is not null and created_at>=now()-interval '30 days' group by delivery_status) s),
 'suppressed',(select count(*) from trade_private.tradarr_email_suppression),
 'oldest_pending',(select min(created_at) from trade_private.tradarr_email_outbox where status in ('pending','retry','processing')));
end $$;
revoke all on function public.tradarr_admin_email_health() from public,anon;
grant execute on function public.tradarr_admin_email_health() to authenticated;
