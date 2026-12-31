
-- Controlled owner moderation of marketplace listings; no deletion of records,
-- applicants, members, payments, or existing work.
create or replace function public.tradarr_admin_close_marketplace_listing(p_kind text,p_id uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare recipient uuid; new_status text; audit_id uuid; target text;
begin
 if not (select trade_private.tradarr_staff_authorised()) then raise exception 'Verified owner and second factor required' using errcode='42501';end if;
 if p_id is null or char_length(btrim(coalesce(p_reason,''))) not between 12 and 2000 then raise exception 'Provide a valid listing and a reason between 12 and 2000 characters' using errcode='22023';end if;
 if p_kind='Crew request' then
  update public.crew_requests set status='closed' where id=p_id and status='open' and expires_at>now() returning owner_id into recipient;
  target:='crew_request';new_status:='closed';
 elsif p_kind='Group request' then
  update public.trade_collectives set status='closed' where id=p_id and status='open' and closes_at>now() returning organiser_id into recipient;
  target:='group_request';new_status:='closed';
 elsif p_kind='Group offer' then
  update public.trade_collective_offers set status='withdrawn' where id=p_id and status='active' returning tradesperson_id into recipient;
  target:='group_offer';new_status:='withdrawn';
 else raise exception 'Unsupported listing type' using errcode='22023';end if;
 if recipient is null then raise exception 'This listing is no longer open or was not found' using errcode='22023';end if;
 insert into public.tradarr_admin_audit(actor_id,action,target_type,target_id,reason,metadata)
 values((select auth.uid()),'marketplace_listing_closed',target,p_id,btrim(p_reason),jsonb_build_object('status',new_status))
 returning id into audit_id;
 insert into public.tradarr_notifications(recipient_id,event_key,kind,title,body,data)
 values(recipient,'admin-marketplace:'||audit_id::text,'support_update','Your listing has been closed',
 'Your Tradar listing was closed by administration. Existing records are retained. Contact support if you need further information.',
 jsonb_build_object('listing_id',p_id,'listing_type',target))
 on conflict(recipient_id,event_key) do nothing;
 return jsonb_build_object('status',new_status,'audit_id',audit_id);
end $$;
revoke all on function public.tradarr_admin_close_marketplace_listing(text,uuid,text) from public,anon;
grant execute on function public.tradarr_admin_close_marketplace_listing(text,uuid,text) to authenticated;
