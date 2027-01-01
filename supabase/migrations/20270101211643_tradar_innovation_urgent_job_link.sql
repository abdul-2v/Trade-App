-- Link either existing regular or urgent jobs, without modifying those jobs.
create or replace function public.tradar_innovation_job_guard() returns trigger language plpgsql set search_path='' as $$
declare jid uuid; source text;
begin
 if nullif(new.payload->>'jobId','') is null then return new; end if;
 jid:=(new.payload->>'jobId')::uuid; source:=coalesce(new.payload->>'jobSource','job');
 if source='job' then
  if not exists(select 1 from public.jobs j where j.id=jid and ((new.workspace='customer' and j.customer_id=new.owner_id) or (new.workspace='tradesperson' and j.accepted_tradesperson_id=new.owner_id))) then raise exception 'Selected job does not belong to this workspace'; end if;
 elsif source='urgent' then
  if not exists(select 1 from public.urgent_requests j where j.id=jid and ((new.workspace='customer' and j.customer_id=new.owner_id) or (new.workspace='tradesperson' and j.accepted_tradesperson_id=new.owner_id))) then raise exception 'Selected urgent job does not belong to this workspace'; end if;
 else raise exception 'Unknown job source'; end if;
 return new;
end $$;
revoke execute on function public.tradar_innovation_job_guard() from public,anon,authenticated;
