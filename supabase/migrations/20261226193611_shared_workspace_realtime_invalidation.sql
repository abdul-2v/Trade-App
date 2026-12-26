-- Proposed shared-client invalidation extension. Stream only account revision
-- numbers; automotive reports, vehicle data and appointment rows stay private.
-- Existing owner-only RLS on tradarr_workspace_revision remains unchanged.
begin;

create function trade_private.tradarr_touch_participant_workspace()
returns trigger
language plpgsql security definer set search_path=''
as $$
declare
 previous_a uuid; previous_b uuid; next_a uuid; next_b uuid; uid uuid;
begin
 if tg_op<>'INSERT' then
  previous_a:=(to_jsonb(old)->>tg_argv[0])::uuid;
  previous_b:=(to_jsonb(old)->>tg_argv[1])::uuid;
 end if;
 if tg_op<>'DELETE' then
  next_a:=(to_jsonb(new)->>tg_argv[0])::uuid;
  next_b:=(to_jsonb(new)->>tg_argv[1])::uuid;
 end if;
 -- Touch each old/new participant exactly once in stable lock order.
 for uid in select distinct x from unnest(array[previous_a,previous_b,next_a,next_b]) x
            where x is not null order by x
 loop
  perform trade_private.tradarr_touch_workspace(uid);
 end loop;
 return null;
exception when others then
 raise warning 'Participant workspace invalidation delayed (SQLSTATE %)',sqlstate;
 return null;
end $$;

revoke all on function trade_private.tradarr_touch_participant_workspace() from public,anon,authenticated,service_role;

create trigger tradarr_auto_vehicle_workspace
 after insert or update or delete on public.tradarr_auto_vehicles
 for each row execute function trade_private.tradarr_touch_owner_workspace('owner_id');
create trigger tradarr_auto_record_workspace
 after insert or update or delete on public.tradarr_auto_records
 for each row execute function trade_private.tradarr_touch_owner_workspace('owner_id');
create trigger tradarr_auto_report_workspace
 after insert or update or delete on public.tradarr_auto_reports
 for each row execute function trade_private.tradarr_touch_participant_workspace('sender_id','recipient_id');
create trigger tradarr_appointment_participant_workspace
 after insert or update or delete on public.trade_appointments
 for each row execute function trade_private.tradarr_touch_participant_workspace('tradesperson_id','customer_id');

commit;
