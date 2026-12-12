CREATE OR REPLACE FUNCTION trade_private.tradarr_send_nearby_flexible(p_job uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); j public.jobs%rowtype; cnt integer;
begin
 if actor is null or trade_private.tradarr_account_suspended(actor) then
  raise exception 'Sign in with an active account' using errcode='42501';
 end if;
 select * into j from public.jobs where id=p_job and customer_id=actor for update;
 if not found then raise exception 'Request not available' using errcode='42501';end if;
 if j.accepted_tradesperson_id is not null or j.status not in ('posted','offered') or j.flexible_deadline is null or j.flexible_deadline<=now() then
  raise exception 'This request is no longer open for matching' using errcode='22023';
 end if;
 if j.job_mode='normal' and j.timing='Flexible' then
  select count(*) into cnt from public.job_offers where job_id=j.id and status='offered';
  return jsonb_build_object('id',j.id,'candidate_count',cnt,'mode','normal');
 end if;
 if j.job_mode not in ('route','street_run') or exists(select 1 from public.job_offers where job_id=j.id) then
  raise exception 'This request already has journey invitations or is not eligible' using errcode='22023';
 end if;
 if j.latitude is null or j.longitude is null then raise exception 'Job area required' using errcode='22023';end if;
 -- Existing route-matching trigger locks this same job before issuing offers.
 -- The existing notification trigger creates one job_offer notification per invite.
 insert into public.job_offers(job_id,tradesperson_id,distance_miles,status)
 select j.id,q.user_id,round(q.miles::numeric,2),'offered'
 from (
  select t.user_id,d.miles,(a.is_available and (a.available_until is null or a.available_until>now())) online
  from public.tradesperson_profiles t join public.trade_availability a on a.user_id=t.user_id
  cross join lateral (select trade_private.pulse_miles(j.latitude,j.longitude,a.work_area_latitude,a.work_area_longitude) miles) d
  where t.user_id<>actor and t.primary_trade=j.trade
    and a.work_area_latitude is not null and a.work_area_longitude is not null
    and d.miles<=least(j.search_radius_miles,coalesce(a.service_radius_miles,20))
    and not trade_private.crew_blocked(actor,t.user_id)
    and not trade_private.tradarr_account_suspended(t.user_id)
    and not trade_private.tradarr_trade_paused(t.user_id)
  order by online desc nulls last,d.miles,t.user_id limit 8
 ) q on conflict(job_id,tradesperson_id) do nothing;
 get diagnostics cnt=row_count;
 if cnt>0 then
  update public.jobs set job_mode='normal',timing='Flexible',status='offered',updated_at=now() where id=j.id;
 end if;
 return jsonb_build_object('id',j.id,'candidate_count',cnt,'mode',case when cnt>0 then 'normal' else j.job_mode end);
end;
$function$;
revoke all on function trade_private.tradarr_send_nearby_flexible(uuid) from public,anon,authenticated;
grant execute on function trade_private.tradarr_send_nearby_flexible(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.tradarr_send_nearby_flexible(p_job uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select trade_private.tradarr_send_nearby_flexible(p_job);
$function$;
revoke all on function public.tradarr_send_nearby_flexible(uuid) from public,anon,authenticated;
grant execute on function public.tradarr_send_nearby_flexible(uuid) to authenticated;
