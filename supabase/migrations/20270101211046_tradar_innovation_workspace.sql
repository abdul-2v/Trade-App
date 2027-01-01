-- Private innovation workspace and explicit one-record invitations.
-- New tables only. No existing job, payment or account writes.
create table public.tradar_innovation_records (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 workspace text not null check (workspace in ('customer','tradesperson')),
 kind text not null check (kind in ('part','cover','room','fit','supplier','van','recall','weather','instrument','finish','relay','stock','circle','live','surplus')),
 title text not null check(char_length(title) between 1 and 120),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=1500000),
 check (kind not in ('relay','circle','live','surplus') or (not (payload ? 'photo') and not (payload ? 'secondPhoto'))),
 revision integer not null default 1 check(revision>=1),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index innovation_owner_kind on public.tradar_innovation_records(owner_id,workspace,kind,updated_at desc);
create table public.tradar_innovation_invites (
 id uuid primary key default gen_random_uuid(),
 record_id uuid not null references public.tradar_innovation_records(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 token uuid not null unique default gen_random_uuid(),
 expires_at timestamptz not null default now()+interval '7 days',
 revoked boolean not null default false,
 claimed_by uuid references auth.users(id) on delete cascade,
 response text not null default '' check(char_length(response)<=3000),
 owner_decision text not null default 'pending' check(owner_decision in ('pending','accepted','declined')),
 decision text not null default 'pending' check(decision in ('pending','accepted','declined')),
 created_at timestamptz not null default now()
);
create index innovation_invites_owner on public.tradar_innovation_invites(owner_id,record_id);
create index innovation_invites_recipient on public.tradar_innovation_invites(claimed_by,record_id) where not revoked;
alter table public.tradar_innovation_records enable row level security;
alter table public.tradar_innovation_invites enable row level security;
revoke all on public.tradar_innovation_records,public.tradar_innovation_invites from public,anon,authenticated;
grant select,insert,update,delete on public.tradar_innovation_records to authenticated;
-- Invite table only exposes selected fields. Token is returned on explicit invite creation.
grant select(id,record_id,owner_id,expires_at,revoked,claimed_by,response,decision,owner_decision,created_at) on public.tradar_innovation_invites to authenticated;
create policy innovation_invite_view on public.tradar_innovation_invites for select to authenticated
 using(owner_id=(select auth.uid()) or claimed_by=(select auth.uid()));
create policy innovation_record_view on public.tradar_innovation_records for select to authenticated
 using(owner_id=(select auth.uid()) or (kind in ('relay','circle','live','surplus') and exists(
  select 1 from public.tradar_innovation_invites i where i.record_id=tradar_innovation_records.id and i.claimed_by=(select auth.uid()) and not i.revoked and i.expires_at>now() and i.decision<>'declined' and i.owner_decision<>'declined')));
create policy innovation_record_insert on public.tradar_innovation_records for insert to authenticated
 with check(owner_id=(select auth.uid()));
create policy innovation_record_update on public.tradar_innovation_records for update to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy innovation_record_delete on public.tradar_innovation_records for delete to authenticated
 using(owner_id=(select auth.uid()));
-- Keep identity and role immutable. Increment revision server-side for every edit.
create function public.tradar_innovation_touch() returns trigger language plpgsql set search_path='' as $$
begin
 if new.owner_id<>old.owner_id or new.workspace<>old.workspace or new.kind<>old.kind or new.id<>old.id then raise exception 'Record identity cannot change'; end if;
 new.created_at=old.created_at; new.updated_at=now(); new.revision=old.revision+1; return new;
end $$;
create trigger innovation_touch before update on public.tradar_innovation_records for each row execute function public.tradar_innovation_touch();
revoke execute on function public.tradar_innovation_touch() from public,anon,authenticated;
-- SECURITY DEFINER functions use explicit auth checks and fully qualified objects.
create function public.tradar_innovation_invite(p_record uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; r public.tradar_innovation_records%rowtype; who uuid:=auth.uid();
begin
 if who is null then raise exception 'Sign in required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(who::text,0));
 select * into r from public.tradar_innovation_records where id=p_record and owner_id=who for update;
 if not found or r.kind not in ('relay','circle','live','surplus') then raise exception 'This record cannot be shared'; end if;
 if r.kind='relay' and r.workspace='tradesperson' and r.payload->>'consent' is distinct from 'Confirmed permission to share this scope' then raise exception 'Confirm customer permission before sharing'; end if;
 if r.payload ? 'photo' or r.payload ? 'secondPhoto' then raise exception 'Remove private photos before sharing'; end if;
 if (select count(*) from public.tradar_innovation_invites where owner_id=who and created_at>now()-interval '1 day')>=30 then raise exception 'Daily invitation limit reached'; end if;
 if (select count(*) from public.tradar_innovation_invites where owner_id=who and record_id=p_record and not revoked and expires_at>now())>=10 then raise exception 'Invitation limit reached'; end if;
 insert into public.tradar_innovation_invites(record_id,owner_id) values(p_record,who) returning token into result;
 return result;
end $$;
create function public.tradar_innovation_claim(p_code uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; who uuid:=auth.uid();
begin
 if who is null then raise exception 'Sign in required'; end if;
 update public.tradar_innovation_invites set claimed_by=who
 where token=p_code and not revoked and expires_at>now() and owner_id<>who and (claimed_by is null or claimed_by=who) and decision<>'declined'
 returning record_id into result;
 if result is null then raise exception 'Invalid, expired or previously claimed invitation'; end if;
 return result;
end $$;
create function public.tradar_innovation_respond(p_invite uuid,p_decision text,p_response text) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; who uuid:=auth.uid();
begin
 if who is null or p_decision not in ('accepted','declined') or char_length(coalesce(p_response,''))>3000 then raise exception 'Invalid response'; end if;
 if exists(select 1 from public.tradar_innovation_invites i join public.tradar_innovation_records r on r.id=i.record_id where i.id=p_invite and i.claimed_by=who and r.kind='circle' and r.payload->>'permission'='View only') and coalesce(p_response,'')<>'' then raise exception 'This invitation is view only'; end if;
 update public.tradar_innovation_invites set decision=p_decision,response=coalesce(p_response,'') where id=p_invite and claimed_by=who and not revoked and expires_at>now() and decision<>'declined' returning record_id into result;
 if result is null then raise exception 'Invitation unavailable'; end if; return result;
end $$;
create function public.tradar_innovation_revoke(p_invite uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; who uuid:=auth.uid();
begin
 if who is null then raise exception 'Sign in required'; end if;
 update public.tradar_innovation_invites set revoked=true where id=p_invite and owner_id=who returning record_id into result;
 if result is null then raise exception 'Invitation unavailable'; end if; return result;
end $$;
revoke execute on function public.tradar_innovation_invite(uuid),public.tradar_innovation_claim(uuid),public.tradar_innovation_respond(uuid,text,text),public.tradar_innovation_revoke(uuid) from public,anon;
grant execute on function public.tradar_innovation_invite(uuid),public.tradar_innovation_claim(uuid),public.tradar_innovation_respond(uuid,text,text),public.tradar_innovation_revoke(uuid) to authenticated;

create function public.tradar_innovation_owner_decide(p_invite uuid,p_decision text) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; who uuid:=auth.uid(); target_kind text; target_record uuid;
begin
 if who is null or p_decision not in ('accepted','declined') then raise exception 'Invalid decision'; end if;
 select r.id,r.kind into target_record,target_kind from public.tradar_innovation_records r join public.tradar_innovation_invites i on i.record_id=r.id where i.id=p_invite and r.owner_id=who for update of r;
 if not found then raise exception 'Invitation unavailable'; end if;
 if target_kind='surplus' and p_decision='accepted' and exists(select 1 from public.tradar_innovation_invites where record_id=target_record and id<>p_invite and owner_decision='accepted' and not revoked) then raise exception 'An enquiry has already been accepted for this offer'; end if;
 update public.tradar_innovation_invites set owner_decision=p_decision where id=p_invite and owner_id=who and claimed_by is not null and not revoked and expires_at>now() and owner_decision='pending' returning record_id into result;
 if result is null then raise exception 'Invitation unavailable or already decided'; end if;
 if target_kind='surplus' and p_decision='accepted' then update public.tradar_innovation_surplus set active=false where record_id=result; end if;
 return result;
end $$;
revoke execute on function public.tradar_innovation_owner_decide(uuid,text) from public,anon;
grant execute on function public.tradar_innovation_owner_decide(uuid,text) to authenticated;
create table public.tradar_innovation_surplus (
 record_id uuid primary key references public.tradar_innovation_records(id) on delete cascade,
 seller_id uuid not null references auth.users(id) on delete cascade,
 product text not null check(char_length(product) between 1 and 150),
 quantity numeric not null check(quantity>0 and quantity<=100000),
 condition text not null check(condition in ('Unopened','Unused intact')),
 area text not null check(char_length(area) between 1 and 80),
 price numeric check(price>=0 and price<=1000000),
 expires_at timestamptz not null,
 active boolean not null default true
);
alter table public.tradar_innovation_surplus enable row level security;
revoke all on public.tradar_innovation_surplus from public,anon,authenticated;
grant select on public.tradar_innovation_surplus to authenticated;
create policy innovation_surplus_read on public.tradar_innovation_surplus for select to authenticated using (seller_id=(select auth.uid()) or (active and expires_at>now()));
create function public.tradar_innovation_publish(p_record uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare r public.tradar_innovation_records%rowtype; who uuid:=auth.uid(); q numeric; p numeric; e timestamptz;
begin
 if who is null then raise exception 'Sign in required'; end if;
 select * into r from public.tradar_innovation_records where id=p_record and owner_id=who and kind='surplus';
 if not found then raise exception 'Listing unavailable'; end if;
 if r.payload->>'category' not in ('Tiles','Non-structural flooring','Decorative trim','Unused non-safety-critical dry materials') or r.payload->>'category' is null or r.payload->>'attestation' is distinct from 'Confirmed unused and non-hazardous' then raise exception 'Confirm permitted safe material category before publishing'; end if;
 q:=(r.payload->>'quantity')::numeric; p:=nullif(r.payload->>'price','')::numeric;
 e:=coalesce(nullif(r.payload->>'expiry','')::timestamptz,now()+interval '7 days');
 if e<=now() or e>now()+interval '30 days' then raise exception 'Expiry must be within 30 days'; end if;
 insert into public.tradar_innovation_surplus(record_id,seller_id,product,quantity,condition,area,price,expires_at)
 values (r.id,who,r.payload->>'product',q,r.payload->>'condition',r.payload->>'area',p,e)
 on conflict(record_id) do update set product=excluded.product,quantity=excluded.quantity,condition=excluded.condition,area=excluded.area,price=excluded.price,expires_at=excluded.expires_at,active=true;
 return r.id;
end $$;
create function public.tradar_innovation_unpublish(p_record uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; who uuid:=auth.uid();
begin
 if who is null then raise exception 'Sign in required'; end if;
 update public.tradar_innovation_surplus set active=false where record_id=p_record and seller_id=who returning record_id into result;
 if result is null then raise exception 'Listing unavailable'; end if; return result;
end $$;
create function public.tradar_innovation_request_surplus(p_record uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare s public.tradar_innovation_surplus%rowtype; who uuid:=auth.uid(); result uuid;
begin
 if who is null then raise exception 'Sign in required'; end if;
 select * into s from public.tradar_innovation_surplus where record_id=p_record and active and expires_at>now() and seller_id<>who for update;
 if not found then raise exception 'Listing unavailable'; end if;
 select record_id into result from public.tradar_innovation_invites where record_id=p_record and claimed_by=who and not revoked and expires_at>now() and owner_decision<>'declined' and decision<>'declined' limit 1;
 if result is not null then return result; end if;
 if (select count(*) from public.tradar_innovation_invites where record_id=p_record and not revoked and expires_at>now())>=25 then raise exception 'Listing has reached its enquiry limit'; end if;
 insert into public.tradar_innovation_invites(record_id,owner_id,claimed_by,expires_at,decision) values(p_record,s.seller_id,who,least(s.expires_at,now()+interval '7 days'),'accepted');
 return p_record;
end $$;
revoke execute on function public.tradar_innovation_publish(uuid),public.tradar_innovation_unpublish(uuid),public.tradar_innovation_request_surplus(uuid) from public,anon;
grant execute on function public.tradar_innovation_publish(uuid),public.tradar_innovation_unpublish(uuid),public.tradar_innovation_request_surplus(uuid) to authenticated;
-- Invalidate any published listing after edit, requiring explicit republication.
create function public.tradar_innovation_listing_refresh() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.kind='surplus' and new.payload is distinct from old.payload then update public.tradar_innovation_surplus set active=false where record_id=old.id; end if;
 return new;
end $$;
create trigger innovation_listing_refresh after update on public.tradar_innovation_records for each row execute function public.tradar_innovation_listing_refresh();
revoke execute on function public.tradar_innovation_listing_refresh() from public,anon,authenticated;

-- A direct invitation can only target a public directory result for the chosen approximate area.
create function public.tradar_innovation_invite_target(p_record uuid,p_recipient uuid,p_lat double precision,p_lng double precision,p_trade text) returns uuid language plpgsql security definer set search_path='' as $$
declare r public.tradar_innovation_records%rowtype; who uuid:=auth.uid(); result uuid;
begin
 if who is null or p_recipient=who or trade_private.tradarr_trade_paused(p_recipient) then raise exception 'Invalid or unavailable recipient'; end if;
 perform pg_advisory_xact_lock(hashtextextended(who::text,0));
 select * into r from public.tradar_innovation_records where id=p_record and owner_id=who and kind in ('relay','live');
 if not found then raise exception 'Record unavailable'; end if;
 if r.kind='relay' and r.workspace='tradesperson' and r.payload->>'consent' is distinct from 'Confirmed permission to share this scope' then raise exception 'Confirm customer permission before sharing'; end if;
 if not exists(select 1 from public.tradarr_public_find_trades(p_lat,p_lng,nullif(p_trade,''),25,20) t where t.trader_id=p_recipient) then raise exception 'Recipient is not in this public search'; end if;
 if (select count(*) from public.tradar_innovation_invites where owner_id=who and created_at>now()-interval '1 day')>=30 then raise exception 'Daily invitation limit reached'; end if;
 select id into result from public.tradar_innovation_invites where record_id=p_record and claimed_by=p_recipient and not revoked and expires_at>now() and decision<>'declined' and owner_decision<>'declined' limit 1;
 if result is not null then return result; end if;
 insert into public.tradar_innovation_invites(record_id,owner_id,claimed_by) values(p_record,who,p_recipient) returning id into result;
 return result;
end $$;
revoke execute on function public.tradar_innovation_invite_target(uuid,uuid,double precision,double precision,text) from public,anon;
grant execute on function public.tradar_innovation_invite_target(uuid,uuid,double precision,double precision,text) to authenticated;
-- Check that a selected real job belongs to the writer. No job status/assignment changes.
create function public.tradar_innovation_job_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if nullif(new.payload->>'jobId','') is not null and not exists(
 select 1 from public.jobs j where j.id=(new.payload->>'jobId')::uuid and
 ((new.workspace='customer' and j.customer_id=new.owner_id) or (new.workspace='tradesperson' and j.accepted_tradesperson_id=new.owner_id))
 ) then raise exception 'Selected job does not belong to this workspace'; end if;
 return new;
end $$;
create trigger innovation_job_guard before insert or update on public.tradar_innovation_records for each row execute function public.tradar_innovation_job_guard();
revoke execute on function public.tradar_innovation_job_guard() from public,anon,authenticated;
