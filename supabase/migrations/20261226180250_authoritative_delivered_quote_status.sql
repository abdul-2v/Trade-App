-- Proposed: delivered in-app quote status is derived from the customer's
-- actual proposal decision, not a trader-side manual status button.
-- Keep existing external quote workflows and existing RLS unchanged.
begin;
create or replace function trade_private.tradarr_guard_delivered_quote()
returns trigger language plpgsql set search_path='' as $$
declare delivery public.trade_customer_proposals%rowtype;
begin
 select * into delivery from public.trade_customer_proposals p where p.quote_id=old.id;
 if not found then return new; end if;
 if (to_jsonb(new)-'status'-'invoice_id'-'updated_at')
    is distinct from (to_jsonb(old)-'status'-'invoice_id'-'updated_at') then
  raise exception 'An issued quotation cannot be edited; create a revised quote instead' using errcode='42501';
 end if;
 if new.status is distinct from old.status then
  if old.status='converted' then
   raise exception 'A converted quotation cannot change its status' using errcode='23514';
  end if;
  if new.status='accepted' and delivery.decision<>'accepted'
     or new.status='declined' and delivery.decision<>'declined'
     or new.status='sent' and delivery.decision not in ('pending','changes_requested')
     or new.status='draft' then
   raise exception 'Only the customer decision may change a delivered quotation status' using errcode='42501';
  end if;
 end if;
 -- An invoice deletion can clear the FK; it must never allow an arbitrary
 -- non-null replacement or a new conversion without the exact accepted job.
 if (new.invoice_id is distinct from old.invoice_id and new.invoice_id is not null)
    or (new.status='converted' and new.status is distinct from old.status) then
  if delivery.decision<>'accepted' or new.status<>'converted' or new.invoice_id is null
    or not exists(select 1 from public.trade_invoices i
     where i.id=new.invoice_id and i.quote_id=new.id and i.tradesperson_id=new.tradesperson_id
       and i.source='app' and i.app_job_id is not distinct from delivery.job_id
       and i.urgent_request_id is not distinct from delivery.urgent_request_id)
    or not (
     (delivery.job_id is not null and exists(select 1 from public.jobs j where j.id=delivery.job_id
       and j.customer_id=delivery.customer_id and j.accepted_tradesperson_id=new.tradesperson_id))
      or (delivery.urgent_request_id is not null and exists(select 1 from public.urgent_requests j
       where j.id=delivery.urgent_request_id and j.customer_id=delivery.customer_id
         and j.accepted_tradesperson_id=new.tradesperson_id))
    ) then
   raise exception 'The customer must accept the quotation and the job must be assigned before conversion' using errcode='23514';
  end if;
 end if;
 return new;
end $$;
revoke all on function trade_private.tradarr_guard_delivered_quote() from public,anon,authenticated,service_role;
commit;
