-- Shared backend integrity and private workspace refresh.
-- The database, not either client, owns collective counts and immutable links.
revoke update on public.trade_collectives from public, anon, authenticated;
grant update(status) on public.trade_collectives to authenticated;
revoke update on public.trade_collective_offers from public, anon, authenticated;
grant update(status) on public.trade_collective_offers to authenticated;
revoke update on public.trade_customer_proposals from public, anon, authenticated;
grant update(decision,feedback) on public.trade_customer_proposals to authenticated;

-- A quote's customer must belong to the same business on edits as on creation.
alter policy trade_quotes_edit on public.trade_quotes
 with check (tradesperson_id=(select auth.uid())
 and trade_private.same_owner_customer(customer_id,tradesperson_id)
 and (invoice_id is null or exists(select 1 from public.trade_invoices i
 where i.id=trade_quotes.invoice_id and i.quote_id=trade_quotes.id
 and i.tradesperson_id=(select auth.uid()))));

-- Serialize membership additions with closure. Keep existing target_homes as a goal, not a capacity.
create or replace function trade_private.tradarr_collective_join_guard()
returns trigger language plpgsql security definer set search_path='' as $$
declare g public.trade_collectives%rowtype;
begin
 select * into g from public.trade_collectives where id=new.collective_id for no key update;
 if not found or g.status<>'open' or g.closes_at<=now() then
  raise exception 'This collective is closed or expired' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function trade_private.tradarr_collective_join_guard() from public,anon,authenticated;
create trigger tradarr_collective_join_guard before insert on public.trade_collective_members
for each row execute function trade_private.tradarr_collective_join_guard();

-- Atomic deltas avoid stale count snapshots when two households join or leave concurrently.
-- Reconcile existing counters once while the migration holds table locks.
lock table public.trade_collectives,public.trade_collective_members in share row exclusive mode;
update public.trade_collectives g set member_count=(select count(*) from public.trade_collective_members m where m.collective_id=g.id)
where member_count<>(select count(*) from public.trade_collective_members m where m.collective_id=g.id);
create or replace function trade_private.tradarr_collective_member_count()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  update public.trade_collectives set member_count=member_count+1 where id=new.collective_id;
  return new;
 else
  update public.trade_collectives set member_count=member_count-1 where id=old.collective_id;
  return old;
 end if;
end $$;

-- Only expose the already-private revision counter. Never publish customer documents or financial rows.
create or replace function trade_private.tradarr_touch_owner_workspace()
returns trigger language plpgsql security definer set search_path='' as $$
declare previous_uid uuid;next_uid uuid;uid uuid;
begin
 if tg_op<>'INSERT' then previous_uid:=(to_jsonb(old)->>tg_argv[0])::uuid;end if;
 if tg_op<>'DELETE' then next_uid:=(to_jsonb(new)->>tg_argv[0])::uuid;end if;
 for uid in select distinct x from unnest(array[previous_uid,next_uid]) x where x is not null order by x
 loop perform trade_private.tradarr_touch_workspace(uid);end loop;
 return null;
exception when others then
 raise warning 'Owner workspace invalidation delayed (SQLSTATE %)',sqlstate;
 return null;
end $$;
revoke all on function trade_private.tradarr_touch_owner_workspace() from public,anon,authenticated,service_role;
do $$
declare r record;
begin
 for r in select * from (values
 ('trade_customers','tradesperson_id'),('trade_job_costs','tradesperson_id'),
 ('trade_suite_documents','tradesperson_id'),('trade_suite_reminders','tradesperson_id'),
 ('trade_suite_job_tasks','tradesperson_id'),('trade_suite_crew_hours','tradesperson_id'),
 ('trade_suite_booking_profile','tradesperson_id'),('trade_suite_radar_prefs','tradesperson_id'),
 ('trade_route_plans','tradesperson_id'),('trade_working_hours','tradesperson_id'),
 ('customer_properties','customer_id'),('customer_home_records','customer_id'),
 ('customer_firstfix_briefs','customer_id'),('customer_onejob_projects','customer_id'),
 ('customer_price_checks','customer_id'),('saved_tradespeople','customer_id'),
 ('saved_merchants','user_id'),('crew_saved','owner_id'),('crew_requests','owner_id'),
 ('crew_profiles','user_id'),('trade_collective_members','customer_id'),
 ('trade_collective_offers','tradesperson_id'),('trade_collectives','organiser_id'),
 ('trade_grid_requests','customer_id'),('trade_grid_slots','tradesperson_id')
 ) as v(tab,owner_column)
 loop
 execute format('create trigger tradarr_owner_workspace after insert or update or delete on public.%I for each row execute function trade_private.tradarr_touch_owner_workspace(%L)',r.tab,r.owner_column);
 end loop;
end $$;
-- Verify the privilege boundary before committing.
do $$
begin
 if has_column_privilege('authenticated','public.trade_collectives','member_count','UPDATE')
 or has_column_privilege('authenticated','public.trade_collective_offers','collective_id','UPDATE')
 or has_column_privilege('authenticated','public.trade_customer_proposals','document','UPDATE')
 or not has_column_privilege('authenticated','public.trade_customer_proposals','decision','UPDATE')
 or not has_column_privilege('authenticated','public.trade_collectives','status','UPDATE') then
 raise exception 'Unexpected client privileges after hardening';
 end if;
end $$;
