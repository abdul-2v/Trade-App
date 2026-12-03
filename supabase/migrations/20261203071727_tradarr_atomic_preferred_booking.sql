-- Apply to an isolated Supabase project first. Existing clients and RPCs are unchanged.
-- The private receipt persists an original request hash, not a second copy of address/description.
create table trade_private.tradarr_preferred_booking_receipts (
 request_id uuid primary key references public.jobs(id) on delete cascade,
 customer_id uuid not null,
 fingerprint bytea not null check (octet_length(fingerprint)=32)
);
alter table trade_private.tradarr_preferred_booking_receipts enable row level security;
revoke all on table trade_private.tradarr_preferred_booking_receipts from public, anon, authenticated;
grant select (request_id,customer_id,fingerprint), insert (request_id,customer_id,fingerprint)
 on trade_private.tradarr_preferred_booking_receipts to authenticated;
create policy preferred_booking_receipt_owner_read on trade_private.tradarr_preferred_booking_receipts
 for select to authenticated using (customer_id=(select auth.uid()));
create policy preferred_booking_receipt_owner_insert on trade_private.tradarr_preferred_booking_receipts
 for insert to authenticated with check (
  customer_id=(select auth.uid()) and exists (
   select 1 from public.jobs j where j.id=request_id and j.customer_id=(select auth.uid())
  )
 );

create function public.tradarr_request_preferred_booking(
 p_request_id uuid, p_tradesperson_id uuid, p_issue text, p_location_source text,
 p_postcode text, p_latitude double precision, p_longitude double precision,
 p_requested_start timestamptz, p_requested_end timestamptz
) returns uuid language plpgsql security invoker set search_path='' as $$
declare
 actor uuid := (select auth.uid());
 issue text := btrim(coalesce(p_issue,''));
 code text;
 district text;
 public_label text;
 private_label text;
 receipt bytea;
 fingerprint bytea;
 trade_name text;
 area_lat double precision;
 area_lon double precision;
 provider_radius numeric;
 distance double precision;
 slot_is_configured boolean;
 slot_is_available boolean;
 minutes numeric;
 local_start timestamp;
 canonical_start timestamptz;
 result_id uuid;
begin
 if actor is null or trade_private.tradarr_account_suspended(actor) then
  raise exception 'Sign in with an active account' using errcode='42501';
 end if;
 if p_request_id is null or p_tradesperson_id is null
   or p_location_source is null or p_location_source not in ('postcode','phone')
   or char_length(issue) not between 3 and 1000
   or octet_length(coalesce(p_postcode,''))>16
   or p_latitude is null or p_latitude not between 49 and 61
   or p_longitude is null or p_longitude not between -9 and 3
   or p_requested_start is null or not isfinite(p_requested_start)
   or p_requested_end is null or not isfinite(p_requested_end) then
  raise exception 'Check the booking details' using errcode='22023';
 end if;
 code:=regexp_replace(upper(coalesce(p_postcode,'')),'[[:space:]]','','g');
 if p_location_source='postcode' then
  if code !~ '^[A-Z]{1,2}[0-9][A-Z0-9]?([0-9][A-Z]{2})?$' then
   raise exception 'Enter a valid UK postcode or district' using errcode='22023';
  end if;
  if code ~ '[0-9][A-Z]{2}$' then
   district:=left(code,length(code)-3);
   private_label:=district||' '||right(code,3);
  else district:=code; private_label:=district; end if;
  public_label:='Customer postcode area '||district;
 else
  if code<>'' then raise exception 'Unexpected postcode' using errcode='22023'; end if;
  public_label:='Approximate phone location';
  private_label:='Phone position; confirm the actual job address';
 end if;

 fingerprint:=sha256(convert_to(jsonb_build_array(
  p_tradesperson_id,issue,p_location_source,code,p_latitude,p_longitude,
  extract(epoch from p_requested_start),extract(epoch from p_requested_end)
 )::text,'UTF8'));
 -- Serialize replays for this actor/key before reading the committed receipt.
 perform pg_advisory_xact_lock(hashtextextended(actor::text||':'||p_request_id::text,12709));
 select r.fingerprint into receipt from trade_private.tradarr_preferred_booking_receipts r
 where r.request_id=p_request_id and r.customer_id=actor;
 if found then
  if receipt<>fingerprint then
   raise exception 'This submission was already used for different booking details' using errcode='22023';
  end if;
  return p_request_id;
 end if;

 local_start:=p_requested_start at time zone 'Europe/London';
 minutes:=extract(epoch from p_requested_end-p_requested_start)/60;
 if minutes not in (30,60,90,120,180) or extract(second from local_start)<>0
   or p_requested_start<=now()+interval '30 minutes'
   or local_start::date>(now() at time zone 'Europe/London')::date+30 then
  raise exception 'Choose a future booking slot and a supported duration' using errcode='22023';
 end if;
 -- Match the first instance of a repeated local hour chosen by both clients.
 canonical_start:=(local_start at time zone 'UTC')-interval '1 hour';
 if (canonical_start at time zone 'Europe/London')<>local_start then
  canonical_start:=local_start at time zone 'Europe/London';
 end if;
 if p_requested_start<>canonical_start then
  raise exception 'Choose the advertised UK booking time' using errcode='22023';
 end if;

 if p_tradesperson_id=actor
   or trade_private.crew_blocked(actor,p_tradesperson_id)
   or trade_private.tradarr_account_suspended(p_tradesperson_id)
   or trade_private.tradarr_trade_paused(p_tradesperson_id) then
  raise exception 'This tradesperson is not available for this request' using errcode='42501';
 end if;
 select t.primary_trade,a.work_area_latitude,a.work_area_longitude,a.service_radius_miles
 into trade_name,area_lat,area_lon,provider_radius
 from public.tradesperson_profiles t
 join public.trade_availability a on a.user_id=t.user_id
 where t.user_id=p_tradesperson_id;
 if not found or trade_name is null
   or area_lat is null or area_lat not between 49 and 61
   or area_lon is null or area_lon not between -9 and 3
   or provider_radius is null or provider_radius not between 1 and 50 then
  raise exception 'This tradesperson has no eligible published work area' using errcode='22023';
 end if;
 -- Use the declared work area, never a recent device coordinate.
 distance:=2*3958.7613*asin(sqrt(least(1.0,greatest(0.0,
  power(sin(radians(area_lat-p_latitude)/2),2)+cos(radians(p_latitude))*cos(radians(area_lat))*
  power(sin(radians(area_lon-p_longitude)/2),2)
 ))));
 if distance>provider_radius then
  raise exception 'This location is outside the tradesperson’s work area' using errcode='22023';
 end if;

 -- Share the trader diary's existing lock while validating advertised slots.
 -- This creates an invitation, not a reservation: acceptance must still
 -- pass the diary's existing conflict trigger, including unconfigured hours.
 perform pg_advisory_xact_lock(hashtextextended(p_tradesperson_id::text,913));
 select coalesce(bool_or(s.configured),false),
  coalesce(bool_or(s.starts_at=p_requested_start and s.ends_at=p_requested_end),false)
 into slot_is_configured,slot_is_available
 from public.tradarr_suggest_booking_slots(p_tradesperson_id,local_start::date,minutes::integer) s;
 if slot_is_configured and not slot_is_available then
  raise exception 'That slot is no longer available. Choose another time.' using errcode='23P01';
 end if;

 insert into public.jobs(id,customer_id,trade,issue,job_mode,timing,
  requested_start,requested_end,latitude,longitude,location_label,
  search_radius_miles,preferred_tradesperson_id,status)
 values(p_request_id,actor,trade_name,issue,'normal','Scheduled',
  p_requested_start,p_requested_end,round(p_latitude::numeric,2),round(p_longitude::numeric,2),
  public_label,provider_radius,p_tradesperson_id,'offered')
 on conflict (id) do nothing returning id into result_id;
 if result_id is null then
  raise exception 'Could not confirm this booking submission' using errcode='22023';
 end if;
 insert into public.job_locations(job_id,customer_id,latitude,longitude,address_label)
 values(result_id,actor,p_latitude,p_longitude,private_label);
 -- Report broad distance only; do not infer or publish exact private location.
 insert into public.job_offers(job_id,tradesperson_id,distance_miles,status)
 values(result_id,p_tradesperson_id,round(distance::numeric),'offered');
 insert into trade_private.tradarr_preferred_booking_receipts(request_id,customer_id,fingerprint)
 values(result_id,actor,fingerprint);
 return result_id;
end $$;

revoke all on function public.tradarr_request_preferred_booking(
 uuid,uuid,text,text,text,double precision,double precision,timestamptz,timestamptz
) from public,anon;
grant execute on function public.tradarr_request_preferred_booking(
 uuid,uuid,text,text,text,double precision,double precision,timestamptz,timestamptz
) to authenticated;
