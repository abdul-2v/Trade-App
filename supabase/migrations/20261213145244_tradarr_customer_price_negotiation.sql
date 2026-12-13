alter table public.tradarr_job_price_proposals add column if not exists decision text not null default 'pending' check (decision in ('pending','accepted','countered','counter_accepted','declined')), add column if not exists counter_amount numeric check (counter_amount between 0.01 and 1000000 and counter_amount=round(counter_amount,2)), add column if not exists response_note text not null default '' check (length(response_note)<=500), add column if not exists responded_at timestamptz;
create or replace function trade_private.tradarr_respond_job_price(p_id uuid,p_decision text,p_amount numeric,p_note text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); r public.tradarr_job_price_proposals%rowtype; owner uuid; assigned uuid; state text; cid uuid; n text:=btrim(coalesce(p_note,'')); msg text;
begin
 if a is null or trade_private.tradarr_account_suspended(a) then raise exception 'Sign in to respond' using errcode='42501'; end if;
 select * into r from public.tradarr_job_price_proposals where id=p_id and a in (customer_id,tradesperson_id);
 if not found then raise exception 'Proposal unavailable' using errcode='42501';end if;
 if r.job_id is not null then
 select customer_id,accepted_tradesperson_id,status into owner,assigned,state from public.jobs where id=r.job_id for update;
 if state not in ('posted','offered','accepted','en_route','arrived','in_progress') or not (assigned is not distinct from r.tradesperson_id or (assigned is null and exists(select 1 from public.job_offers where job_id=r.job_id and tradesperson_id=r.tradesperson_id and status='offered'))) then raise exception 'Job no longer available'; end if;
 else
 select customer_id,accepted_tradesperson_id,status into owner,assigned,state from public.urgent_requests where id=r.urgent_request_id for update;
 if state not in ('searching','matched','accepted','en_route','arrived') or not (assigned is not distinct from r.tradesperson_id or (assigned is null and exists(select 1 from public.urgent_request_offers where request_id=r.urgent_request_id and tradesperson_id=r.tradesperson_id and status='offered'))) then raise exception 'Job no longer available'; end if;
 end if;
 if owner is distinct from r.customer_id or trade_private.crew_blocked(r.customer_id,r.tradesperson_id) or trade_private.tradarr_account_suspended(r.customer_id) or trade_private.tradarr_account_suspended(r.tradesperson_id) or trade_private.tradarr_trade_paused(r.tradesperson_id) then raise exception 'Proposal unavailable' using errcode='42501';end if;
 select * into r from public.tradarr_job_price_proposals where id=p_id for update;
 if exists(select 1 from public.tradarr_job_price_proposals x where x.customer_id=r.customer_id and x.tradesperson_id=r.tradesperson_id and x.job_id is not distinct from r.job_id and x.urgent_request_id is not distinct from r.urgent_request_id and (x.created_at,x.id)>(r.created_at,r.id)) then raise exception 'A newer proposal is available';end if;
 if length(n)>500 then raise exception 'Note is too long';end if;
 if a=r.customer_id and r.decision='pending' and p_decision in ('accepted','countered','declined') then
 if p_decision='countered' and (p_amount is null or p_amount<0.01 or p_amount>1000000 or p_amount<>round(p_amount,2)) then raise exception 'Enter a valid counter price';end if;
 update public.tradarr_job_price_proposals set decision=p_decision,counter_amount=case when p_decision='countered' then p_amount end,response_note=n,responded_at=now() where id=p_id;
 msg:=case p_decision when 'accepted' then 'Customer accepted the proposed price: £'||to_char(r.amount,'FM999999990.00') when 'countered' then 'Customer counter-proposed: £'||to_char(p_amount,'FM999999990.00') else 'Customer declined the proposed price' end;
 elsif a=r.tradesperson_id and r.decision='countered' and p_decision='counter_accepted' then
 update public.tradarr_job_price_proposals set decision=p_decision,responded_at=now() where id=p_id;
 msg:='Tradesperson accepted the counter-proposal: £'||to_char(r.counter_amount,'FM999999990.00');
 else raise exception 'This proposal has already been answered or is unavailable';end if;
 insert into public.conversations(customer_id,tradesperson_id) values(r.customer_id,r.tradesperson_id) on conflict(customer_id,tradesperson_id) do nothing;
 select id into cid from public.conversations where customer_id=r.customer_id and tradesperson_id=r.tradesperson_id;
 insert into public.messages(conversation_id,sender_id,body,client_token) values(cid,a,msg||case when n<>'' then chr(10)||n else '' end||chr(10)||'View the job pricing details. No booking or payment is confirmed.',gen_random_uuid());
 return p_id;
end $$;
create or replace function public.tradarr_respond_job_price(p_id uuid,p_decision text,p_amount numeric default null,p_note text default '') returns uuid language sql set search_path='' as $$ select trade_private.tradarr_respond_job_price(p_id,p_decision,p_amount,p_note) $$;
revoke all on function public.tradarr_respond_job_price(uuid,text,numeric,text),trade_private.tradarr_respond_job_price(uuid,text,numeric,text) from public,anon;
grant execute on function public.tradarr_respond_job_price(uuid,text,numeric,text),trade_private.tradarr_respond_job_price(uuid,text,numeric,text) to authenticated;
notify pgrst,'reload schema';
