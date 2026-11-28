-- Additional Activity/push events; existing email-only events remain separate to prevent duplicate emails.
alter table public.tradarr_notifications drop constraint tradarr_notifications_kind_check;
alter table public.tradarr_notifications add constraint tradarr_notifications_kind_check check(kind in
('message','job_offer','job_accepted','job_status','appointment','appointment_change','route_match','quote_update','appointment_reminder','invoice_update','verification_update','support_update','admin_notice','crew_update',
'grid_update','scope_update','handover_update','review_update','payment_update','billing_update','safety_update','job_lifecycle','booking_lifecycle','support_ack'));

create function trade_private.tradarr_extra_activity()
returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid;k text;heading text;key text;screen text;ref uuid;inv record;partner uuid;
begin
 if tg_table_name='trade_grid_requests' then
  if tg_op='UPDATE' then if new.status is not distinct from old.status then return null;end if;end if;
  recipient:=case when new.status in ('pending','withdrawn') then new.slot_tradesperson_id else new.customer_id end;
  k:='grid_update';heading:=case new.status when 'pending' then 'New Grid booking request' when 'accepted' then 'Grid booking confirmed' when 'declined' then 'Grid request declined' when 'withdrawn' then 'Grid request withdrawn' end;
  key:='grid:'||new.id||':'||new.status;screen:=case when new.status in ('pending','withdrawn') then 'tradeGrid' else 'grid' end;ref:=new.id;
 elsif tg_table_name='tradarr_scope_changes' then
  if tg_op='UPDATE' then if new.status is not distinct from old.status then return null;end if;end if;
  recipient:=case when new.status in ('pending','withdrawn') then new.customer_id else new.tradesperson_id end;
  k:='scope_update';heading:=case new.status when 'pending' then 'Scope change needs approval' when 'approved' then 'Scope change approved' when 'declined' then 'Scope change declined' when 'withdrawn' then 'Scope change withdrawn' end;
  key:='scope-activity:'||new.id||':'||new.status;screen:=case when recipient=new.customer_id then 'assurance' else 'tradeAssurance' end;ref:=new.job_id;
 elsif tg_table_name='tradarr_job_handovers' then
  if tg_op='UPDATE' then if new.status is not distinct from old.status then return null;end if;end if;
  recipient:=case when new.status='awaiting_customer' then new.customer_id else new.tradesperson_id end;
  k:='handover_update';heading:=case new.status when 'awaiting_customer' then 'Job handover ready to review' when 'acknowledged' then 'Job handover acknowledged' when 'followup_requested' then 'Handover follow-up requested' end;
  key:='handover-activity:'||new.id||':'||new.status||':'||coalesce(extract(epoch from new.responded_at)::text,extract(epoch from new.created_at)::text);screen:=case when recipient=new.customer_id then 'assurance' else 'tradeAssurance' end;ref:=new.job_id;
 elsif tg_table_name in ('job_reviews','market_job_reviews') and tg_op='INSERT' then
  recipient:=new.tradesperson_id;k:='review_update';heading:='You received a new review';key:=tg_table_name||':'||new.id;screen:='tradeProfile';ref:=new.id;
 elsif tg_table_name='trade_invoice_payments' and tg_op='INSERT' then
  select i.* into inv from public.trade_invoices i where i.id=new.invoice_id and i.tradesperson_id=new.tradesperson_id;
  if not found then return null;end if;
  recipient:=inv.tradesperson_id;k:='payment_update';heading:='Invoice payment recorded';key:='payment-activity:'||new.id;screen:='tradeInvoices';ref:=inv.id;
  -- Customer receives full-paid alert from existing invoice trigger. Only add partial payment.
  if inv.source='app' and inv.status='sent' and inv.total>(select coalesce(sum(p.amount),0) from public.trade_invoice_payments p where p.invoice_id=inv.id) then
   if inv.app_job_id is not null then select j.customer_id into partner from public.jobs j where j.id=inv.app_job_id and j.accepted_tradesperson_id=inv.tradesperson_id;
   elsif inv.urgent_request_id is not null then select r.customer_id into partner from public.urgent_requests r where r.id=inv.urgent_request_id and r.accepted_tradesperson_id=inv.tradesperson_id;end if;
   if partner is not null then insert into public.tradarr_notifications(recipient_id,event_key,kind,title,body,data)
   values(partner,key,'payment_update','Invoice payment recorded','A payment was recorded by your tradesperson. Review your invoice in the app.',jsonb_build_object('screen','customerInvoices','invoiceId',inv.id)) on conflict(recipient_id,event_key) do nothing;end if;
  end if;
 elsif tg_table_name='tradarr_memberships' then
  if new.provider not in ('apple','google','web') or new.last_verified_at is null or not exists(select 1 from public.tradarr_membership_provider_records r where r.user_id=new.user_id and r.provider=new.provider) then return null;end if;
  if tg_op='UPDATE' then
   if row(new.status,new.valid_until,new.tier) is not distinct from row(old.status,old.valid_until,old.tier) then return null;end if;
   if new.status='active' and old.status='active' and new.valid_until>old.valid_until then heading:='Membership renewed';end if;
  end if;
  heading:=coalesce(heading,case new.status when 'active' then 'Membership activated' when 'cancelled' then 'Membership cancellation recorded' when 'expired' then 'Membership ended' when 'grace' then 'Membership needs attention' end);
  recipient:=new.user_id;k:='billing_update';key:='membership-activity:'||new.user_id||':'||new.provider||':'||new.status||':'||coalesce(extract(epoch from new.valid_until)::bigint::text,'none');screen:='tradePro';ref:=new.user_id;
 elsif tg_table_name='tradarr_account_deletion_requests' then
  if tg_op='UPDATE' then if old.status is not distinct from new.status then return null;end if;end if;
  recipient:=new.user_id;k:='safety_update';heading:=case new.status when 'requested' then 'Account deletion request received' when 'reviewing' then 'Deletion request under review' when 'ready_for_deletion' then 'Deletion request has progressed' when 'declined' then 'Deletion request updated' end;
  key:='deletion-activity:'||new.id||':'||new.status;screen:='accountSafety';ref:=new.id;
 elsif tg_table_name='tradarr_safety_reports' then
  if tg_op='UPDATE' then if new.status is not distinct from old.status then return null;end if;end if;
  recipient:=new.reporter_id;k:='safety_update';heading:=case when tg_op='INSERT' then 'Safety report received' else 'Safety report updated' end;key:='report-activity:'||new.id||':'||new.status;screen:='accountSafety';ref:=new.id;
 elsif tg_table_name='support_requests' and tg_op='INSERT' then
  recipient:=new.submitted_by;k:='support_ack';heading:='Support request received';key:='support-activity:'||new.id;screen:='support';ref:=new.id;
 elsif tg_table_name='jobs' then
  if tg_op='UPDATE' then if old.status is not distinct from new.status then return null;end if;end if;
  if new.status='expired' then recipient:=new.customer_id;heading:='Job request expired';screen:='requests';
  elsif new.status='completed' then recipient:=new.accepted_tradesperson_id;heading:='Job completion recorded';screen:='tradeJobs';
  else return null;end if;
  k:='job_lifecycle';key:='extra-job:'||new.id||':'||new.status;ref:=new.id;
 elsif tg_table_name='urgent_requests' and tg_op='UPDATE' then
  if new.status is not distinct from old.status or new.status<>'completed' then return null;end if;
  recipient:=new.accepted_tradesperson_id;k:='job_lifecycle';heading:='Urgent job completion recorded';screen:='tradeJobs';ref:=new.id;key:='extra-urgent:'||new.id||':'||new.status;
 elsif tg_table_name='trade_appointments' and tg_op='UPDATE' then
  -- Avoid duplicate job/grid workflow notifications; notify only standalone diary appointments.
  if new.job_id is not null or new.grid_request_id is not null or new.customer_id is null then return null;end if;
  if row(new.status,new.starts_at,new.ends_at) is not distinct from row(old.status,old.starts_at,old.ends_at) then return null;end if;
  recipient:=case when auth.uid()=new.customer_id then new.tradesperson_id else new.customer_id end;
  k:='booking_lifecycle';heading:=case new.status when 'cancelled' then 'Appointment cancelled' when 'completed' then 'Appointment completed' else 'Appointment updated' end;
  key:='standalone-visit:'||new.id||':'||new.status||':'||extract(epoch from new.starts_at)::text||':'||extract(epoch from new.ends_at)::text;screen:=case when recipient=new.tradesperson_id then 'tradeDiary' else 'requests' end;ref:=new.id;
 end if;
 if recipient is not null and heading is not null then
  insert into public.tradarr_notifications(recipient_id,event_key,kind,title,body,data)
  values(recipient,key,k,heading,'Open the app to review the update securely.',jsonb_build_object('screen',screen,'referenceId',ref))
  on conflict(recipient_id,event_key) do nothing;
 end if;
 return null;
exception when others then raise warning 'Additional activity failed (SQLSTATE %)',sqlstate;return null;
end $$;
revoke all on function trade_private.tradarr_extra_activity() from public,anon,authenticated,service_role;
create trigger tradarr_grid_activity after insert or update of status on public.trade_grid_requests for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_scope_activity after insert or update of status on public.tradarr_scope_changes for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_handover_activity after insert or update of status on public.tradarr_job_handovers for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_urgent_review_activity after insert on public.job_reviews for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_standard_review_activity after insert on public.market_job_reviews for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_payment_activity after insert on public.trade_invoice_payments for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_membership_activity after insert or update of status,valid_until,tier on public.tradarr_memberships for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_deletion_activity after insert or update of status on public.tradarr_account_deletion_requests for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_report_activity after insert or update of status on public.tradarr_safety_reports for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_support_ack_activity after insert on public.support_requests for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_extra_job_activity after update of status on public.jobs for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_extra_urgent_activity after update of status on public.urgent_requests for each row execute function trade_private.tradarr_extra_activity();
create trigger tradarr_standalone_visit_activity after update of status,starts_at,ends_at on public.trade_appointments for each row execute function trade_private.tradarr_extra_activity();

-- Scheduled notices with one event per relevant milestone; no extra email from these new kinds.
create function trade_private.tradarr_daily_activity()
returns void language plpgsql security definer set search_path='' as $$
begin
 insert into public.tradarr_notifications(recipient_id,event_key,kind,title,body,data)
 select coalesce(j.customer_id,u.customer_id),'invoice-overdue-activity:'||i.id||':'||i.due_date||':'||((now() at time zone 'Europe/London')::date-i.due_date),
 'payment_update','Invoice may be overdue','Review your invoice and recorded payments in the app.',jsonb_build_object('screen','customerInvoices','invoiceId',i.id)
 from public.trade_invoices i left join public.jobs j on j.id=i.app_job_id and j.accepted_tradesperson_id=i.tradesperson_id
 left join public.urgent_requests u on u.id=i.urgent_request_id and u.accepted_tradesperson_id=i.tradesperson_id
 where i.source='app' and i.status='sent' and (now() at time zone 'Europe/London')::date-i.due_date in (1,7,14)
 and coalesce(j.customer_id,u.customer_id) is not null and i.total>(select coalesce(sum(p.amount),0) from public.trade_invoice_payments p where p.invoice_id=i.id)
 on conflict(recipient_id,event_key) do nothing;
 insert into public.tradarr_notifications(recipient_id,event_key,kind,title,body,data)
 select m.user_id,'membership-reminder-activity:'||m.user_id||':'||extract(epoch from m.valid_until)::bigint,'billing_update','Membership period ending soon','Review the current membership period and store settings.',jsonb_build_object('screen','tradePro')
 from public.tradarr_memberships m where m.status='active' and m.provider in ('apple','google','web') and m.last_verified_at is not null
 and (m.valid_until at time zone 'Europe/London')::date=(now() at time zone 'Europe/London')::date+3
 and exists(select 1 from public.tradarr_membership_provider_records p where p.user_id=m.user_id and p.provider=m.provider)
 on conflict(recipient_id,event_key) do nothing;
end $$;
revoke all on function trade_private.tradarr_daily_activity() from public,anon,authenticated,service_role;
select cron.schedule('tradarr-daily-activity','20 9 * * *','select trade_private.tradarr_daily_activity()');
