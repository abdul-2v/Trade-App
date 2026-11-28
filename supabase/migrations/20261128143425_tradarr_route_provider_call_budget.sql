-- Count actual billable provider calls, not just button presses.
create table trade_private.tradarr_route_provider_daily(
 usage_day date primary key,
 request_count int not null default 0 check(request_count>=0)
);
alter table trade_private.tradarr_route_provider_daily enable row level security;
revoke all on trade_private.tradarr_route_provider_daily from public,anon,authenticated,service_role;
create function public.tradarr_consume_route_provider_call()
returns boolean language plpgsql security definer set search_path='' as $$
declare admitted boolean;
begin
 if current_setting('role',true) is distinct from 'service_role' then raise exception 'Service only' using errcode='42501';end if;
 -- Conservative pilot cap; use a Google Cloud quota as an additional hard limit.
 insert into trade_private.tradarr_route_provider_daily(usage_day,request_count)
 values((now() at time zone 'UTC')::date,1)
 on conflict(usage_day) do update set request_count=tradarr_route_provider_daily.request_count+1
 where tradarr_route_provider_daily.request_count<200 returning true into admitted;
 return coalesce(admitted,false);
end $$;
revoke all on function public.tradarr_consume_route_provider_call() from public,anon,authenticated;
grant execute on function public.tradarr_consume_route_provider_call() to service_role;
select cron.schedule('tradarr-prune-route-provider-counts','45 3 * * *','delete from trade_private.tradarr_route_provider_daily where usage_day<(now() at time zone ''UTC'')::date-30');
