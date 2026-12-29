-- Owner-private Crew management; existing public Crew marketplace remains unchanged.
create table public.crew_team_members (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (char_length(btrim(name)) between 1 and 120),
 role text not null check (role in ('employee','skilled','helper','apprentice','subcontractor')),
 status text not null default 'active' check (status in ('active','away','archived')),
 notes text not null default '' check (char_length(notes)<=2000),
 created_at timestamptz not null default now(),
 unique (owner_id,id)
);
create table public.crew_team_tasks (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 member_id uuid not null,
 title text not null check (char_length(btrim(title)) between 1 and 160),
 kind text not null check (kind in ('work','training')),
 due_on date not null,
 status text not null default 'planned' check (status in ('planned','in_progress','done','cancelled')),
 notes text not null default '' check (char_length(notes)<=2000),
 actual_hours numeric(5,2) not null default 0 check (actual_hours between 0 and 24),
 hourly_cost numeric(10,2) check (hourly_cost between 0 and 100000),
 created_at timestamptz not null default now(),
 foreign key (owner_id,member_id) references public.crew_team_members(owner_id,id) on delete cascade
);
create index crew_team_tasks_owner_due on public.crew_team_tasks(owner_id,due_on);
create index crew_team_tasks_member on public.crew_team_tasks(owner_id,member_id);
alter table public.crew_team_members enable row level security;
alter table public.crew_team_tasks enable row level security;
revoke all on public.crew_team_members,public.crew_team_tasks from public,anon,authenticated;
grant select,insert,update on public.crew_team_members,public.crew_team_tasks to authenticated;
create policy crew_team_members_read on public.crew_team_members for select to authenticated using (owner_id=(select auth.uid()));
create policy crew_team_members_insert on public.crew_team_members for insert to authenticated with check (owner_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_type='tradesperson') and not trade_private.tradarr_account_suspended((select auth.uid())) and not trade_private.tradarr_trade_paused((select auth.uid())));
create policy crew_team_members_update on public.crew_team_members for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_type='tradesperson') and not trade_private.tradarr_account_suspended((select auth.uid())) and not trade_private.tradarr_trade_paused((select auth.uid())));
create policy crew_team_tasks_read on public.crew_team_tasks for select to authenticated using (owner_id=(select auth.uid()));
create policy crew_team_tasks_insert on public.crew_team_tasks for insert to authenticated with check (owner_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_type='tradesperson') and not trade_private.tradarr_account_suspended((select auth.uid())) and not trade_private.tradarr_trade_paused((select auth.uid())));
create policy crew_team_tasks_update on public.crew_team_tasks for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_type='tradesperson') and not trade_private.tradarr_account_suspended((select auth.uid())) and not trade_private.tradarr_trade_paused((select auth.uid())));
-- Create the group and its first indicative price in a single transaction.
create function public.create_trade_group_offer(p_group_id uuid,p_offer_id uuid,p_trade text,p_service text,p_area text,p_target integer,p_price numeric,p_terms text,p_includes_vat boolean,p_earliest date default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_owner uuid := auth.uid();
begin
 if v_owner is null or not exists(select 1 from public.profiles p where p.id=v_owner and p.account_type='tradesperson') or trade_private.tradarr_account_suspended(v_owner) or trade_private.tradarr_trade_paused(v_owner) then
  raise exception 'An eligible trade account is required';
 end if;
 if exists(select 1 from public.trade_collectives g join public.trade_collective_offers o on o.collective_id=g.id where g.id=p_group_id and o.id=p_offer_id and g.organiser_id=v_owner and o.tradesperson_id=v_owner and g.trade=btrim(p_trade) and g.service=btrim(p_service) and g.area_label=btrim(p_area) and g.target_homes=p_target and o.price_per_home=p_price and o.terms=btrim(p_terms) and o.includes_vat=p_includes_vat and o.earliest_date is not distinct from p_earliest) then return p_group_id; end if;
 if p_group_id is null or p_offer_id is null or p_target is null or p_target not between 2 and 25 or p_price is null or p_price<=0 or p_price>=1000000 or p_price<>round(p_price,2) or p_includes_vat is null or (p_earliest is not null and p_earliest<current_date) then raise exception 'Check the group size, price and date'; end if;
 insert into public.trade_collectives(id,organiser_id,trade,service,area_label,target_homes,member_count,status) values(p_group_id,v_owner,btrim(p_trade),btrim(p_service),btrim(p_area),p_target,0,'open');
 insert into public.trade_collective_offers(id,collective_id,tradesperson_id,price_per_home,terms,includes_vat,earliest_date,status) values(p_offer_id,p_group_id,v_owner,p_price,btrim(p_terms),p_includes_vat,p_earliest,'active');
 return p_group_id;
end;
$$;
revoke all on function public.create_trade_group_offer(uuid,uuid,text,text,text,integer,numeric,text,boolean,date) from public,anon,authenticated;
grant execute on function public.create_trade_group_offer(uuid,uuid,text,text,text,integer,numeric,text,boolean,date) to authenticated;
