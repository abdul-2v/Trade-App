-- Older web bundles include responded_at when answering proposals.
-- The existing BEFORE UPDATE trigger unconditionally replaces it with now(),
-- so this compatibility grant cannot change the server-stamped response time.
grant update(responded_at) on public.trade_customer_proposals to authenticated;
do $$ begin
 if has_column_privilege('authenticated','public.trade_customer_proposals','document','UPDATE')
 or not has_column_privilege('authenticated','public.trade_customer_proposals','responded_at','UPDATE') then
 raise exception 'Proposal compatibility privilege check failed';end if;
end $$;
