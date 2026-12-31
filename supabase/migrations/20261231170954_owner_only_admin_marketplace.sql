CREATE OR REPLACE FUNCTION trade_private.tradarr_staff_authorised()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce((select auth.uid()) is not null,false)
  and coalesce((select auth.jwt()->>'aal')='aal2',false)
  and exists(
   select 1 from auth.users u
   where u.id=(select auth.uid()) and u.id='a69fc047-498d-4c6e-9bcc-8b81e5c10b9d'::uuid and u.email_confirmed_at is not null
    and u.raw_app_meta_data->>'tradarr_staff'='true'
  )
  and exists(
   select 1 from auth.sessions s
   where s.user_id=(select auth.uid())
    and s.id::text=(select auth.jwt()->>'session_id')
    and s.aal::text='aal2'
    and (s.not_after is null or s.not_after>now())
  );
$function$
;
-- Owner-only platform oversight. Never return private message bodies, tokens,
-- merchant customer locations, payment identifiers, or credential documents.
create or replace function public.tradarr_admin_marketplace(p_section text default 'overview',p_search text default '',p_limit integer default 50,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; term text:=lower(left(btrim(coalesce(p_search,'')),150)); lim int:=greatest(1,least(100,coalesce(p_limit,50))); off int:=greatest(0,least(coalesce(p_offset,0),100000));
begin
 if not (select trade_private.tradarr_staff_authorised()) then raise exception 'Verified owner and second factor required' using errcode='42501'; end if;
 if p_section='overview' then
  return jsonb_build_object(
   'reports_open',(select count(*) from public.tradarr_safety_reports where status in ('open','reviewing')),
   'appeals_open',(select count(*) from public.tradarr_moderation_appeals where status in ('open','reviewing')),
   'deletions_open',(select count(*) from public.tradarr_account_deletion_requests where status in ('requested','reviewing','ready_for_deletion')),
   'crew_open',(select count(*) from public.crew_requests where status='open' and expires_at>now()),
   'crew_applications',(select count(*) from public.crew_applications where status in ('applied','shortlisted')),
   'crew_teams',(select count(distinct owner_id) from public.crew_team_members),
   'crew_members',(select count(*) from public.crew_team_members),
   'crew_tasks',(select count(*) from public.crew_team_tasks),
   'groups_open',(select count(*) from public.trade_collectives where status='open' and closes_at>now()),
   'group_offers',(select count(*) from public.trade_collective_offers where status='active'),
   'pro_active',(select count(*) from public.tradarr_memberships where tier in ('pro','business') and status='active' and valid_until>now()),
   'pro_trials',(select count(*) from public.tradarr_memberships where tier in ('pro','business') and status='trial' and valid_until>now()),
   'merchant_saves',(select count(*) from public.saved_merchants),
   'unique_saved_merchants',(select count(distinct osm_id) from public.saved_merchants),
   'messages_7d',(select count(*) from public.messages where created_at>=now()-interval '7 days'),
   'notifications_7d',(select count(*) from public.tradarr_notifications where created_at>=now()-interval '7 days'),
   'generated_at',now());
 end if;
 if p_section not in ('crew','group_offers','memberships','merchants') or p_section is null then raise exception 'Unknown marketplace section' using errcode='22023';end if;
 with records as (
  select id::text as id,title,concat_ws(' · ',trade,area_label,kind) as subtitle,
   case when status='open' and expires_at<=now() then 'expired' else status end as status,
   created_at,jsonb_build_object('record_type','Crew request','owner_id',owner_id,'positions',positions,'pay_amount_gbp',pay_amount,'pay_unit',pay_unit,'employment_basis',employment_basis,'expires_at',expires_at,'applications',(select count(*) from public.crew_applications a where a.request_id=r.id)) as detail
   from public.crew_requests r where p_section='crew'
  union all select a.id::text,'Application for '||r.title,concat_ws(' · ',r.trade,r.area_label),a.status,a.created_at,
   jsonb_build_object('record_type','Crew application','worker_id',a.worker_id,'request_id',a.request_id)
   from public.crew_applications a join public.crew_requests r on r.id=a.request_id where p_section='crew'
  union all select owner_id::text,'Crew team',count(*)::text||' team members','recorded',max(created_at),
   jsonb_build_object('record_type','Crew team','owner_id',owner_id,'members',count(*),'tasks',(select count(*) from public.crew_team_tasks t where t.owner_id=m.owner_id))
   from public.crew_team_members m where p_section='crew' group by owner_id
  union all select id::text,service,concat_ws(' · ',trade,area_label),case when status='open' and closes_at<=now() then 'expired' else status end,created_at,
   jsonb_build_object('record_type','Group request','organiser_id',organiser_id,'target_homes',target_homes,'member_count',member_count,'closes_at',closes_at,'offers',(select count(*) from public.trade_collective_offers o where o.collective_id=c.id))
   from public.trade_collectives c where p_section='group_offers'
  union all select o.id::text,'Offer for '||c.service,concat_ws(' · ',c.trade,c.area_label),o.status,o.created_at,
   jsonb_build_object('record_type','Group offer','group_id',o.collective_id,'trader_id',o.tradesperson_id,'price_per_home_gbp',o.price_per_home,'includes_vat',o.includes_vat,'earliest_date',o.earliest_date)
   from public.trade_collective_offers o join public.trade_collectives c on c.id=o.collective_id where p_section='group_offers'
  union all select m.user_id::text,coalesce(nullif(u.email,''),'Account '||left(m.user_id::text,8)),concat_ws(' · ',initcap(m.tier),m.provider),
   case when m.status in ('active','trial','grace') and m.valid_until<=now() then 'expired' else m.status end,m.updated_at,
   jsonb_build_object('record_type','Membership','tier',m.tier,'provider',m.provider,'valid_until',m.valid_until,'last_verified_at',m.last_verified_at)
   from public.tradarr_memberships m join auth.users u on u.id=m.user_id where p_section='memberships'
  union all select coalesce(nullif(osm_id,''),name),max(name),coalesce(max(kind),'Merchant'), 'saved',max(created_at),
   jsonb_build_object('record_type','Saved merchant','saves',count(*),'osm_id',max(osm_id))
   from public.saved_merchants where p_section='merchants' group by coalesce(nullif(osm_id,''),name)
 ), filtered as (select * from records where term='' or strpos(lower(concat_ws(' ',id,title,subtitle,status,detail::text)),term)>0),
 paged as (select * from filtered order by created_at desc nulls last,id limit lim offset off)
 select jsonb_build_object('total',(select count(*) from filtered),'offset',off,'limit',lim,'records',coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc nulls last,p.id) from paged p),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.tradarr_admin_marketplace(text,text,integer,integer) from public,anon;
grant execute on function public.tradarr_admin_marketplace(text,text,integer,integer) to authenticated;
