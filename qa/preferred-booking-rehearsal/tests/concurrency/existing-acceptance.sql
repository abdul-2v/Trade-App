create or replace function trade_private.tradarr_check_appointment_window()
returns trigger language plpgsql set search_path = '' as $$
begin
 if new.ends_at <= new.starts_at or new.ends_at > new.starts_at + interval '12 hours' then
   raise exception 'Appointment duration must be between 1 minute and 12 hours.' using errcode='22023';
 end if;
 if new.status = 'scheduled' then
   if new.starts_at < now() - interval '2 minutes' then
     raise exception 'Cannot schedule an appointment in the past.' using errcode='22023';
   end if;
   perform pg_advisory_xact_lock(hashtextextended(new.tradesperson_id::text,913));
   if exists (
     select 1 from public.trade_appointments a
     where a.tradesperson_id=new.tradesperson_id
       and a.status='scheduled'
       and a.id is distinct from new.id
       and a.starts_at < new.ends_at and a.ends_at > new.starts_at
   ) then
     raise exception 'This time overlaps an existing appointment. Please choose another time.'
       using errcode='23P01';
   end if;
 end if;
 return new;
end $$;
drop trigger if exists tradarr_appointment_check on public.trade_appointments;
create trigger tradarr_appointment_check before insert or update of starts_at,ends_at,status,tradesperson_id
on public.trade_appointments for each row execute function trade_private.tradarr_check_appointment_window();

-- A tradesperson's acceptance of a dated normal-job offer also reserves the slot.
-- Flexible/route requests without explicit times remain unconfirmed, never a fake booking.
create or replace function trade_private.tradarr_job_schedule_sync()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if new.status='accepted' and old.status is distinct from 'accepted'
    and new.accepted_tradesperson_id is not null and new.requested_start is not null then
   insert into public.trade_appointments
     (tradesperson_id,job_id,title,starts_at,ends_at,status,notes)
   values
     (new.accepted_tradesperson_id,new.id,substring(new.issue for 180),
      new.requested_start,new.requested_end,'scheduled',
      'Confirmed Tradarr job. Discuss access and pricing with the customer.')
   on conflict do nothing
   returning id into v_id;
   if v_id is null then
      select id into v_id from public.trade_appointments where job_id=new.id;
   end if;
   update public.jobs set appointment_id=v_id where id=new.id
     and appointment_id is distinct from v_id;
 elsif new.status in ('cancelled','completed') and old.status is distinct from new.status then
   update public.trade_appointments
      set status=case when new.status='cancelled' then 'cancelled' else 'completed' end,
          updated_at=now()
    where job_id=new.id and status='scheduled';
 end if;
 return null;
end $$;
revoke all on function trade_private.tradarr_job_schedule_sync() from public,anon,authenticated;
drop trigger if exists tradarr_job_schedule_sync on public.jobs;
create trigger tradarr_job_schedule_sync after update of status on public.jobs
for each row execute function trade_private.tradarr_job_schedule_sync();

