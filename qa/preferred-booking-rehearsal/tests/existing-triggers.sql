create or replace function trade_private.tradarr_guard_new_invitation()
returns trigger language plpgsql set search_path='' as $$
declare actor uuid := (select auth.uid()); owner_id uuid; job_status text; assigned_id uuid;
begin
 if current_user in ('postgres','service_role') then return new; end if;
 if tg_table_name='urgent_request_offers' then
  select customer_id,status,accepted_tradesperson_id into owner_id,job_status,assigned_id from public.urgent_requests where id=new.request_id;
 else
  select customer_id,status,accepted_tradesperson_id into owner_id,job_status,assigned_id from public.jobs where id=new.job_id;
 end if;
 if actor is null or owner_id is distinct from actor or assigned_id is not null
   or job_status not in ('searching','posted','offered') or new.status is distinct from 'offered'
   or new.responded_at is not null or new.tradesperson_id=actor
   or trade_private.crew_blocked(actor,new.tradesperson_id)
   or trade_private.tradarr_account_suspended(new.tradesperson_id)
   or trade_private.tradarr_trade_paused(new.tradesperson_id) then
  raise exception 'Cannot send this invitation' using errcode='42501';
 end if;
 new.offered_at:=now();return new;
end $$;
revoke all on function trade_private.tradarr_guard_new_invitation() from public,anon,authenticated;
create trigger tradarr_guard_new_invitation before insert on public.job_offers
for each row execute function trade_private.tradarr_guard_new_invitation();
