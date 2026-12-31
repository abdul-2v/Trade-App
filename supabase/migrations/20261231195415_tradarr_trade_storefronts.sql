-- Additive public business presentation data; no existing profile or payment writes.
-- Existing profile visibility (including moderation) remains authoritative.
create table public.tradarr_trade_storefronts (
 user_id uuid primary key references public.tradesperson_profiles(user_id) on delete cascade,
 headline text not null default '' check(char_length(headline)<=100),
 accent text not null default 'signature' check(accent in ('signature','forest','navy','clay','slate')),
 layout text not null default 'classic' check(layout in ('classic','showcase')),
 experience_years integer check(experience_years between 0 and 80),
 cover_path text,
 services jsonb not null default '[]'::jsonb,
 gallery jsonb not null default '[]'::jsonb,
 updated_at timestamptz not null default now(),
 constraint storefront_cover_owner check(cover_path is null or cover_path ~ ('^'||user_id::text||'/storefront_[A-Za-z0-9_-]{8,45}[.](jpg|png|webp)$')),
 constraint storefront_services_shape check(jsonb_typeof(services)='array' and jsonb_array_length(services)<=12 and octet_length(services::text)<=12000),
 constraint storefront_gallery_shape check(jsonb_typeof(gallery)='array' and jsonb_array_length(gallery)<=6 and octet_length(gallery::text)<=6000)
);
-- Validate each item, including text bounds and owned media references, at the DB.
create function trade_private.tradarr_validate_storefront()
returns trigger language plpgsql security invoker set search_path='' as $$
declare item jsonb; media text; seen text[]:=array[]::text[];
begin
 for item in select value from jsonb_array_elements(new.services) loop
  if jsonb_typeof(item)<>'object' or not (item ?& array['name','detail','price']) or
   (item - array['name','detail','price'])<>'{}'::jsonb or jsonb_typeof(item->'name')<>'string' or
   jsonb_typeof(item->'detail')<>'string' or jsonb_typeof(item->'price')<>'string' or
   char_length(btrim(item->>'name')) not between 1 and 64 or char_length(item->>'detail')>220 or char_length(item->>'price')>40
   then raise exception 'Invalid service details'; end if;
 end loop;
 for item in select value from jsonb_array_elements(new.gallery) loop
  media:=item->>'path';
  if jsonb_typeof(item)<>'object' or not (item ?& array['path','caption']) or
   (item - array['path','caption'])<>'{}'::jsonb or jsonb_typeof(item->'path')<>'string' or
   jsonb_typeof(item->'caption')<>'string' or char_length(item->>'caption')>120 or
   media !~ ('^'||new.user_id::text||'/storefront_[A-Za-z0-9_-]{8,45}[.](jpg|png|webp)$') or media=any(seen)
   then raise exception 'Invalid gallery photo'; end if;
  seen:=array_append(seen,media);
 end loop;
 -- Server-controlled revision for optimistic concurrency.
 if tg_op='UPDATE' then new.updated_at:=greatest(clock_timestamp(),old.updated_at+interval '1 microsecond');
 else new.updated_at:=clock_timestamp(); end if;
 return new;
end; $$;
revoke all on function trade_private.tradarr_validate_storefront() from public,anon,authenticated;
create trigger tradarr_validate_storefront before insert or update on public.tradarr_trade_storefronts
 for each row execute function trade_private.tradarr_validate_storefront();
alter table public.tradarr_trade_storefronts enable row level security;
revoke all on public.tradarr_trade_storefronts from public,anon,authenticated;
grant select on public.tradarr_trade_storefronts to anon,authenticated;
grant insert(user_id,headline,accent,layout,experience_years,cover_path,services,gallery),update(headline,accent,layout,experience_years,cover_path,services,gallery) on public.tradarr_trade_storefronts to authenticated;
create policy storefront_public_read on public.tradarr_trade_storefronts for select to anon,authenticated
 using (exists(select 1 from public.tradesperson_profiles p where p.user_id=tradarr_trade_storefronts.user_id));
create policy storefront_owner_insert on public.tradarr_trade_storefronts for insert to authenticated
 with check(user_id=(select auth.uid()));
create policy storefront_owner_update on public.tradarr_trade_storefronts for update to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- Reuse the workspace's existing suspended-account write guard.
create trigger tradarr_suspended_user_write before insert or update on public.tradarr_trade_storefronts
 for each row execute function trade_private.tradarr_block_suspended_writes();
