-- Enforce the one-hour urgent response window in the database.
create or replace function trade_private.tradarr_guard_urgent_deadline()
returns trigger language plpgsql set search_path = '' as $$
begin
 if tg_op = 'INSERT' then
   new.created_at := pg_catalog.clock_timestamp();
 elsif old.status = 'searching' and new.status = 'matched'
   and (old.created_at is null or old.created_at + interval '1 hour' <= pg_catalog.clock_timestamp()) then
   raise exception 'This urgent call-out has expired. The one-hour response window has ended.' using errcode = 'P0001';
 end if;
 return new;
end;
$$;
revoke all on function trade_private.tradarr_guard_urgent_deadline() from public, anon, authenticated;
create trigger tradarr_guard_urgent_deadline before insert or update of status on public.urgent_requests
for each row execute function trade_private.tradarr_guard_urgent_deadline();
select cron.schedule('tradarr-urgent-expiry-1min','* * * * *',
$job$update public.urgent_requests set status='expired', updated_at=now()
where status='searching' and accepted_tradesperson_id is null and created_at <= now()-interval '1 hour'$job$);
