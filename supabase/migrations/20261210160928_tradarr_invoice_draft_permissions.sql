-- Permit the fields edited by native and web invoice draft editors, not identifiers or job/quote links.
grant update (business_name,business_legal_name,business_address,business_email,business_phone,vat_number,customer_name,customer_address,customer_email,customer_id,description,items,invoice_date,service_date,due_date,vat_rate,subtotal,discount_amount,vat_amount,total,deposit_requested,payment_details,notes) on public.trade_invoices to authenticated;
-- Keep the customer association within the same tradesperson's account.
alter policy "Invoices owner update" on public.trade_invoices
 to authenticated
 using (tradesperson_id=(select auth.uid()))
 with check (tradesperson_id=(select auth.uid()) and trade_private.same_owner_customer(customer_id,tradesperson_id));
-- Existing issued-invoice and immutable-link triggers still apply to all updates.
