-- Allow assigned traders to deliver a forecast even before a job chat exists.
-- Forecasts are informational messages; no appointment, price or payment is changed.
create or replace function trade_private.tradarr_send_job_timing(p_job uuid,p_source text,p_body text,p_token uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); owner uuid; assigned uuid; state text; cid uuid; mid bigint; old_body text; old_cid uuid; prefix text;
begin
 if actor is null or trade_private.tradarr_account_suspended(actor) or trade_private.tradarr_trade_paused(actor) then
  raise exception 'Active trade account required' using errcode='42501';
 end if;
 if p_job is null or p_source is null or p_source not in ('job','urgent') or p_token is null or p_body is null or char_length(p_body)>1200 then
  raise exception 'Invalid timing update' using errcode='22023';
 end if;
 prefix:='Job timing update · Ref '||p_job::text||' · '||p_source||' · ';
 if left(p_body,char_length(prefix))<>prefix then raise exception 'Invalid job reference' using errcode='22023';end if;
 if p_source='urgent' then
  select customer_id,accepted_tradesperson_id,status into owner,assigned,state from public.urgent_requests where id=p_job for update;
  if not found or assigned is distinct from actor or state not in ('matched','accepted','en_route','arrived') then raise exception 'Job is no longer active or assigned' using errcode='42501';end if;
 else
  select customer_id,accepted_tradesperson_id,status into owner,assigned,state from public.jobs where id=p_job for update;
  if not found or assigned is distinct from actor or state not in ('accepted','en_route','arrived','in_progress') then raise exception 'Job is no longer active or assigned' using errcode='42501';end if;
 end if;
 if owner is null or owner=actor or trade_private.crew_blocked(actor,owner) or trade_private.tradarr_account_suspended(owner) then
  raise exception 'Contact unavailable' using errcode='42501';
 end if;
 insert into public.conversations(customer_id,tradesperson_id) values(owner,actor) on conflict(customer_id,tradesperson_id) do nothing;
 select id into cid from public.conversations where customer_id=owner and tradesperson_id=actor;
 select id,body,conversation_id into mid,old_body,old_cid from public.messages where sender_id=actor and client_token=p_token;
 if found then
  if old_body is distinct from p_body or old_cid is distinct from cid then raise exception 'Token already used' using errcode='22023';end if;
  return mid;
 end if;
 if (select count(*) from public.messages where sender_id=actor and created_at>now()-interval '1 hour' and body like 'Job timing update · Ref %')>=30 then
  raise exception 'Too many timing updates. Try again later.' using errcode='22023';
 end if;
 insert into public.messages(conversation_id,sender_id,body,client_token) values(cid,actor,p_body,p_token)
 on conflict(sender_id,client_token) where client_token is not null do nothing returning id into mid;
 if mid is null then
  select id,body,conversation_id into mid,old_body,old_cid from public.messages where sender_id=actor and client_token=p_token;
  if mid is null or old_body is distinct from p_body or old_cid is distinct from cid then raise exception 'Could not confirm timing update' using errcode='22023';end if;
 end if;
 return mid;
end $$;
revoke all on function trade_private.tradarr_send_job_timing(uuid,text,text,uuid) from public,anon;
grant execute on function trade_private.tradarr_send_job_timing(uuid,text,text,uuid) to authenticated;
create or replace function public.tradarr_send_job_timing(p_job uuid,p_source text,p_body text,p_token uuid)
returns bigint language sql security invoker set search_path = '' as $$
 select trade_private.tradarr_send_job_timing(p_job,p_source,p_body,p_token)
$$;
revoke all on function public.tradarr_send_job_timing(uuid,text,text,uuid) from public,anon;
grant execute on function public.tradarr_send_job_timing(uuid,text,text,uuid) to authenticated;
