-- Reconcile a webhook that races the provider response in a separate transaction.
create function trade_private.tradarr_email_receipt_maintenance()
returns void language plpgsql security definer set search_path='' as $$
declare r record;
begin
 for r in select distinct o.provider_id from trade_private.tradarr_email_outbox o join trade_private.tradarr_email_delivery_events e on e.provider_id=o.provider_id
 where e.received_at>=now()-interval '2 days' and (o.delivery_at is null or e.event_at>o.delivery_at or (e.event_type in ('email.complained','email.bounced','email.suppressed') and o.delivery_status not in ('email.complained','email.bounced','email.suppressed')))
 limit 500
 loop perform trade_private.tradarr_reconcile_email(r.provider_id);end loop;
end $$;
revoke all on function trade_private.tradarr_email_receipt_maintenance() from public,anon,authenticated,service_role;
select cron.schedule('tradarr-email-receipt-maintenance','*/15 * * * *','select trade_private.tradarr_email_receipt_maintenance()');
