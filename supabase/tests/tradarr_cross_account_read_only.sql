-- Run as the database administrator in the SQL editor. No production writes.
begin read only;
do $invoice_permissions$
declare c text;
begin
 foreach c in array array['business_name','business_legal_name','business_address','business_email','business_phone','vat_number','customer_name','customer_address','customer_email','customer_id','description','items','invoice_date','service_date','due_date','vat_rate','subtotal','discount_amount','vat_amount','total','deposit_requested','payment_details','notes','invoice_details','status','updated_at'] loop
  if not has_column_privilege('authenticated','public.trade_invoices',c,'UPDATE') then raise exception 'Missing invoice draft permission: %',c;end if;
 end loop;
 foreach c in array array['id','tradesperson_id','invoice_no','source','app_job_id','urgent_request_id','quote_id','created_at'] loop
  if has_column_privilege('authenticated','public.trade_invoices',c,'UPDATE') then raise exception 'Unsafe invoice identity permission: %',c;end if;
 end loop;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='trade_invoices' and policyname='Invoices owner update' and with_check like '%same_owner_customer%') then raise exception 'Invoice customer ownership policy missing';end if;
 if (select count(*) from pg_trigger where tgrelid='public.trade_invoices'::regclass and tgname in ('tradarr_invoice_immutable_link','tradarr_issued_invoice_guard') and tgenabled in ('O','A'))<>2 then raise exception 'Invoice guards missing or disabled';end if;
end $invoice_permissions$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffffff-ffff-4fff-8fff-ffffffffffff","role":"authenticated","aal":"aal1"}',true);
select set_config('request.jwt.claim.sub','ffffffff-ffff-4fff-8fff-ffffffffffff',true);
do $check$
declare t text; n bigint; f text;
begin
 if auth.uid() is distinct from 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid then raise exception 'Synthetic identity not active'; end if;
 foreach t in array array['jobs','job_offers','job_locations','urgent_requests','urgent_request_locations','conversations','messages','trade_appointments','trade_appointment_changes','trade_customer_proposals','trade_quotes','trade_invoices','tradarr_document_drafts','tradarr_notifications'] loop
  execute format('select count(*) from public.%I',t) into n;
  if n<>0 then raise exception 'Unrelated synthetic account sees % records in %',n,t; end if;
 end loop;
 foreach f in array array['tradarr_admin_email_health','tradarr_admin_operations_health','tradarr_admin_reliability_review'] loop
  begin
   execute format('select public.%I()',f);
   raise exception 'Admin function unexpectedly allowed: %',f;
  exception when insufficient_privilege then null;
  end;
 end loop;
end $check$;
reset role;
select 'PASS' as result, 14 as private_tables_checked, 3 as admin_functions_denied,26 as editable_invoice_columns,8 as protected_invoice_columns;
rollback;
