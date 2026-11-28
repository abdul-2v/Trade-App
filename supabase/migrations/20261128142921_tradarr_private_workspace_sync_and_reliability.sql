-- Publish only a private account-scoped invalidation counter, not document payloads.
create table public.tradarr_workspace_revision(
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 1,
 updated_at timestamptz not null default now()
);
alter table public.tradarr_workspace_revision enable row level security;
revoke all on public.tradarr_workspace_revision from public,anon,authenticated;
grant select on public.tradarr_workspace_revision to authenticated;
create policy tradarr_workspace_revision_owner on public.tradarr_workspace_revision for select to authenticated using(user_id=(select auth.uid()));
alter publication supabase_realtime add table public.tradarr_workspace_revision;

create function trade_private.tradarr_touch_workspace(p_user uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_user is null or not exists(select 1 from auth.users where id=p_user and deleted_at is null) then return;end if;
 insert into public.tradarr_workspace_revision(user_id) values(p_user)
 on conflict(user_id) do update set revision=tradarr_workspace_revision.revision+1,updated_at=now();
end $$;
revoke all on function trade_private.tradarr_touch_workspace(uuid) from public,anon,authenticated,service_role;
create function trade_private.tradarr_invalidate_workspace()
returns trigger language plpgsql security definer set search_path='' as $$
declare r jsonb;uid uuid;customer uuid;
begin
 r:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 if tg_table_name='trade_document_presets' then uid:=(r->>'owner_id')::uuid;
 elsif tg_table_name='tradarr_email_preferences' then uid:=(r->>'user_id')::uuid;
 else uid:=(r->>'tradesperson_id')::uuid;end if;
 if tg_table_name='trade_customer_proposals' then customer:=(r->>'customer_id')::uuid;
 elsif tg_table_name='trade_invoices' and r->>'source'='app' then
  if r->>'app_job_id' is not null then select j.customer_id into customer from public.jobs j where j.id=(r->>'app_job_id')::uuid and j.accepted_tradesperson_id=uid;
  elsif r->>'urgent_request_id' is not null then select j.customer_id into customer from public.urgent_requests j where j.id=(r->>'urgent_request_id')::uuid and j.accepted_tradesperson_id=uid;end if;
 elsif tg_table_name='trade_invoice_payments' then
  select coalesce(j.customer_id,u.customer_id) into customer from public.trade_invoices i
  left join public.jobs j on j.id=i.app_job_id and j.accepted_tradesperson_id=i.tradesperson_id
  left join public.urgent_requests u on u.id=i.urgent_request_id and u.accepted_tradesperson_id=i.tradesperson_id
  where i.id=(r->>'invoice_id')::uuid and i.tradesperson_id=uid and i.source='app';
 end if;
 -- Stable UUID order avoids lock inversion when a pair of accounts interacts.
 if customer is not null and customer<>uid and customer<uid then
  perform trade_private.tradarr_touch_workspace(customer);perform trade_private.tradarr_touch_workspace(uid);
 else
  perform trade_private.tradarr_touch_workspace(uid);
  if customer is distinct from uid then perform trade_private.tradarr_touch_workspace(customer);end if;
 end if;
 return null;
exception when others then raise warning 'Workspace invalidation delayed (SQLSTATE %)',sqlstate;return null;
end $$;
revoke all on function trade_private.tradarr_invalidate_workspace() from public,anon,authenticated,service_role;
create trigger tradarr_invoice_workspace after insert or update or delete on public.trade_invoices for each row execute function trade_private.tradarr_invalidate_workspace();
create trigger tradarr_quote_workspace after insert or update or delete on public.trade_quotes for each row execute function trade_private.tradarr_invalidate_workspace();
create trigger tradarr_preset_workspace after insert or update or delete on public.trade_document_presets for each row execute function trade_private.tradarr_invalidate_workspace();
create trigger tradarr_proposal_workspace after insert or update or delete on public.trade_customer_proposals for each row execute function trade_private.tradarr_invalidate_workspace();
create trigger tradarr_payment_workspace after insert or update or delete on public.trade_invoice_payments for each row execute function trade_private.tradarr_invalidate_workspace();
create trigger tradarr_template_workspace after insert or update or delete on public.trade_suite_templates for each row execute function trade_private.tradarr_invalidate_workspace();
create trigger tradarr_email_preference_workspace after insert or update or delete on public.tradarr_email_preferences for each row execute function trade_private.tradarr_invalidate_workspace();

-- Minimal authenticated JS render failure reporting; no error text, stacks, addresses, or device fingerprint.
create table trade_private.tradarr_render_failure_counts(
 user_id uuid not null references auth.users(id) on delete cascade,
 platform text not null check(platform in ('ios','android','web','other')),
 day date not null,
 hits integer not null check(hits between 1 and 10),
 primary key(user_id,platform,day)
);
alter table trade_private.tradarr_render_failure_counts enable row level security;
revoke all on trade_private.tradarr_render_failure_counts from public,anon,authenticated,service_role;
create index tradarr_render_failure_day on trade_private.tradarr_render_failure_counts(day);
create function public.tradarr_report_render_failure(p_platform text)
returns boolean language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();n int;
begin
 if uid is null or p_platform not in ('ios','android','web','other') or p_platform is null then return false;end if;
 if not exists(select 1 from auth.users where id=uid and deleted_at is null) then return false;end if;
 insert into trade_private.tradarr_render_failure_counts(user_id,platform,day,hits)
 values(uid,p_platform,(now() at time zone 'UTC')::date,1)
 on conflict(user_id,platform,day) do update set hits=tradarr_render_failure_counts.hits+1 where tradarr_render_failure_counts.hits<10 returning hits into n;
 return n is not null;
end $$;
revoke all on function public.tradarr_report_render_failure(text) from public,anon;
grant execute on function public.tradarr_report_render_failure(text) to authenticated;
select cron.schedule('tradarr-prune-render-failures','35 3 * * *','delete from trade_private.tradarr_render_failure_counts where day<(now() at time zone ''UTC'')::date-30');

-- Read-only, MFA protected review signals, not automated fraud decisions.
create function public.tradarr_admin_reliability_review()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not trade_private.tradarr_staff_authorised() then raise exception 'Staff and MFA required' using errcode='42501';end if;
 return jsonb_build_object(
 'render_failures',(select coalesce(jsonb_object_agg(platform,n),'{}') from (select platform,sum(hits) n from trade_private.tradarr_render_failure_counts where day>=(now() at time zone 'UTC')::date-6 group by platform) x),
 'review_signals',(select coalesce(jsonb_agg(to_jsonb(s)),'[]') from (
  select user_id,action,hits,bucket from trade_private.tradarr_write_rate
  where bucket>=now()-interval '24 hours' and ((action='job' and hits>=10) or (action='message' and hits>=60) or (action='report' and hits>=16))
  order by bucket desc,user_id limit 30
 ) s),
 'email_delivery_enabled',(select enabled from trade_private.tradarr_email_control),
 'push_devices',(select count(*) from public.tradarr_push_devices where enabled),
 'oldest_push',(select min(created_at) from public.tradarr_push_outbox where status in ('pending','retry','processing')),
 'oldest_email',(select min(created_at) from trade_private.tradarr_email_outbox where status in ('pending','retry','processing')));
end $$;
revoke all on function public.tradarr_admin_reliability_review() from public,anon;
grant execute on function public.tradarr_admin_reliability_review() to authenticated;
