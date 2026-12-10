-- Synthetic invoice rows live only in a temporary table. Never touches live invoice rows.
begin;
create temp table tradarr_invoice_guard_probe(status text,quote_id uuid,app_job_id uuid,urgent_request_id uuid,tradesperson_id uuid,source text,description text,total numeric,updated_at timestamptz) on commit drop;
create trigger probe_immutable_link before update on tradarr_invoice_guard_probe for each row execute function trade_private.tradarr_invoice_immutable_link();
create trigger probe_issued_guard before update on tradarr_invoice_guard_probe for each row execute function trade_private.tradarr_issued_invoice_guard();
insert into tradarr_invoice_guard_probe(status,source,description,total) values('draft','manual','synthetic only',100);
do $probe$
begin
 update pg_temp.tradarr_invoice_guard_probe set total=120,description='draft edited';
 if not exists(select 1 from pg_temp.tradarr_invoice_guard_probe where total=120 and description='draft edited') then raise exception 'Draft edit failed';end if;
 begin
  update pg_temp.tradarr_invoice_guard_probe set app_job_id='ffffffff-ffff-4fff-8fff-ffffffffffff';
  raise exception 'Link reassignment allowed';
 exception when insufficient_privilege then null;end;
 begin
  update pg_temp.tradarr_invoice_guard_probe set status='paid';
  raise exception 'Draft jumped to paid';
 exception when check_violation then null;end;
 update pg_temp.tradarr_invoice_guard_probe set status='sent';
 begin
  update pg_temp.tradarr_invoice_guard_probe set total=999;
  raise exception 'Issued total changed';
 exception when insufficient_privilege then null;end;
 update pg_temp.tradarr_invoice_guard_probe set status='paid';
 if not exists(select 1 from pg_temp.tradarr_invoice_guard_probe where status='paid' and total=120) then raise exception 'Valid status transition failed';end if;
 insert into pg_temp.tradarr_invoice_guard_probe(status,source,quote_id,total) values('draft','manual','ffffffff-ffff-4fff-8fff-ffffffffffff',50);
 begin
  update pg_temp.tradarr_invoice_guard_probe set total=999 where quote_id is not null;
  raise exception 'Quote-linked draft altered';
 exception when insufficient_privilege then null;end;
end $probe$;
rollback;
select 'PASS' result,'draft edit, immutable linkage, valid status transitions, issued and quote-linked protection' checks;
