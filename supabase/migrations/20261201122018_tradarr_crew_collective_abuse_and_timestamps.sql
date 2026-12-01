-- Crew and collective activity must use server-owned ordering and abuse limits.
alter table trade_private.tradarr_write_rate drop constraint tradarr_write_rate_action_check;
alter table trade_private.tradarr_write_rate add constraint tradarr_write_rate_action_check
 check(action in ('job','message','report','crew_request','crew_application','crew_message','collective_request','collective_offer'));
create function trade_private.tradarr_guard_crew_market_write()
returns trigger language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); actor uuid; k text; cap int; bucket_start timestamptz; n int;
begin
 new.created_at:=now();
 case tg_table_name
  when 'crew_requests' then
   actor:=new.owner_id;k:='crew_request';cap:=8;
   if new.expires_at<=now() or new.expires_at>now()+interval '90 days' then
    raise exception 'Choose an expiry within the next 90 days' using errcode='23514';end if;
  when 'crew_applications' then actor:=new.worker_id;k:='crew_application';cap:=20;new.updated_at:=now();
  when 'crew_messages' then actor:=new.sender_id;k:='crew_message';cap:=75;
  when 'trade_collectives' then
   actor:=new.organiser_id;k:='collective_request';cap:=8;
   if new.closes_at<=now() or new.closes_at>now()+interval '90 days' then
    raise exception 'Choose a closing date within the next 90 days' using errcode='23514';end if;
  when 'trade_collective_offers' then actor:=new.tradesperson_id;k:='collective_offer';cap:=20;
  else raise exception 'Unsupported marketplace write';
 end case;
 if uid is null then return new;end if;
 if actor is distinct from uid then raise exception 'Account does not own this request' using errcode='42501';end if;
 if not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null and u.deleted_at is null) then
  raise exception 'Confirm your email before using Crew or Collectives' using errcode='42501';end if;
 if trade_private.tradarr_account_suspended(uid) then
  raise exception 'Use an active account' using errcode='42501';end if;
 bucket_start:=case when k='crew_message' then to_timestamp(floor(extract(epoch from now())/300)*300)
 else date_trunc('hour',now()) end;
 insert into trade_private.tradarr_write_rate(user_id,action,bucket,hits) values(uid,k,bucket_start,1)
 on conflict(user_id,action,bucket) do update set hits=tradarr_write_rate.hits+1
 where tradarr_write_rate.hits<cap returning hits into n;
 if n is null then raise exception 'Too many requests. Please wait and try again.' using errcode='P0001';end if;
 return new;
end $$;
revoke all on function trade_private.tradarr_guard_crew_market_write() from public,anon,authenticated,service_role;
create trigger tradarr_crew_request_guard before insert on public.crew_requests for each row execute function trade_private.tradarr_guard_crew_market_write();
create trigger tradarr_crew_application_guard before insert on public.crew_applications for each row execute function trade_private.tradarr_guard_crew_market_write();
create trigger tradarr_crew_message_guard before insert on public.crew_messages for each row execute function trade_private.tradarr_guard_crew_market_write();
create trigger tradarr_collective_request_guard before insert on public.trade_collectives for each row execute function trade_private.tradarr_guard_crew_market_write();
create trigger tradarr_collective_offer_guard before insert on public.trade_collective_offers for each row execute function trade_private.tradarr_guard_crew_market_write();
