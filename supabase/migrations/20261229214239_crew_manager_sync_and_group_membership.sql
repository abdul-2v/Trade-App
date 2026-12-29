-- A trade-led offer is not a household joining its own group.
-- Preserve the existing organiser auto-join for customer-led collectives.
create or replace function trade_private.tradarr_collective_join_organiser()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.profiles p where p.id=new.organiser_id and p.account_type='tradesperson') then return new; end if;
 insert into public.trade_collective_members(collective_id,customer_id) values(new.id,new.organiser_id);
 return new;
end;
$$;
-- Use the same established cross-client invalidation mechanism as Crew requests and hours.
create trigger tradarr_owner_workspace after insert or update or delete on public.crew_team_members for each row execute function trade_private.tradarr_touch_owner_workspace('owner_id');
create trigger tradarr_owner_workspace after insert or update or delete on public.crew_team_tasks for each row execute function trade_private.tradarr_touch_owner_workspace('owner_id');
