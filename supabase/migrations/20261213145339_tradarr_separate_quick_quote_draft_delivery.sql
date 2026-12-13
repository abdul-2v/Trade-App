create table if not exists trade_private.tradarr_quick_quote_drafts (
 tradesperson_id uuid not null references public.tradesperson_profiles(user_id) on delete cascade,
 job_id uuid not null, source text not null check(source in ('job','urgent')),
 token uuid not null default gen_random_uuid(), amount numeric not null check(amount between 0.01 and 1000000 and amount=round(amount,2)), scope text not null check(length(scope) between 1 and 2000),
 primary key(tradesperson_id,job_id,source)
);
alter table trade_private.tradarr_quick_quote_drafts enable row level security;
revoke all on trade_private.tradarr_quick_quote_drafts from public,anon,authenticated;
create or replace function trade_private.tradarr_job_quote_draft(p_job uuid,p_source text,p_amount numeric,p_scope text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); d trade_private.tradarr_quick_quote_drafts%rowtype; ctx jsonb; sent boolean; clean text:=btrim(coalesce(p_scope,''));
begin
 ctx:=trade_private.tradarr_quote_job_context(p_job,p_source);
 if p_amount is not null then
 if p_amount<0.01 or p_amount>1000000 or p_amount<>round(p_amount,2) or length(clean) not between 1 and 2000 then raise exception 'Enter a valid price and short description';end if;
 insert into trade_private.tradarr_quick_quote_drafts(tradesperson_id,job_id,source,amount,scope) values(a,p_job,p_source,p_amount,clean)
 on conflict(tradesperson_id,job_id,source) do update set amount=excluded.amount,scope=excluded.scope,token=case when exists(select 1 from public.trade_quotes q where q.id=tradarr_quick_quote_drafts.token) then gen_random_uuid() else tradarr_quick_quote_drafts.token end;
 end if;
 select * into d from trade_private.tradarr_quick_quote_drafts where tradesperson_id=a and job_id=p_job and source=p_source;
 if not found then return ctx||jsonb_build_object('draft',null);end if;
 select exists(select 1 from public.trade_customer_proposals where quote_id=d.token and tradesperson_id=a and ((p_source='job' and job_id=p_job) or (p_source='urgent' and urgent_request_id=p_job))) into sent;
 return ctx||jsonb_build_object('draft',jsonb_build_object('token',d.token,'amount',d.amount,'scope',d.scope,'sent',sent));
end $$;
create or replace function public.tradarr_job_quote_draft(p_job uuid,p_source text,p_amount numeric default null,p_scope text default null) returns jsonb language sql set search_path='' as $$ select trade_private.tradarr_job_quote_draft(p_job,p_source,p_amount,p_scope) $$;
revoke all on function public.tradarr_job_quote_draft(uuid,text,numeric,text),trade_private.tradarr_job_quote_draft(uuid,text,numeric,text) from public,anon;
grant execute on function public.tradarr_job_quote_draft(uuid,text,numeric,text),trade_private.tradarr_job_quote_draft(uuid,text,numeric,text) to authenticated;
notify pgrst,'reload schema';
