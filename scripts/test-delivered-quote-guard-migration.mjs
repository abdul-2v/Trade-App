// Synthetic Postgres fixture, never connects to a real account/project.
import assert from 'node:assert/strict';import fs from 'node:fs/promises';
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite();
try{
 await db.exec(`
 create role anon;create role authenticated;create role service_role;create schema trade_private;
 create table public.trade_quotes(id int primary key,tradesperson_id int,customer_id int,status text,invoice_id int,updated_at timestamptz default now(),description text);
 create table public.trade_customer_proposals(quote_id int primary key,customer_id int,tradesperson_id int,decision text,job_id int,urgent_request_id int);
 create table public.trade_invoices(id int primary key,quote_id int,tradesperson_id int,source text,app_job_id int,urgent_request_id int);
 create table public.jobs(id int primary key,customer_id int,accepted_tradesperson_id int);
 create table public.urgent_requests(id int primary key,customer_id int,accepted_tradesperson_id int);
 create function trade_private.tradarr_guard_delivered_quote() returns trigger language plpgsql as $$ begin return new;end $$;
 create trigger tradarr_guard_delivered_quote before update on public.trade_quotes for each row execute function trade_private.tradarr_guard_delivered_quote();
 insert into public.trade_quotes values(1,1,1,'sent',null,now(),'external'),(2,1,2,'sent',null,now(),'delivered'),(3,1,2,'sent',null,now(),'urgent');
 insert into public.trade_customer_proposals values(2,2,1,'pending',1,null),(3,2,1,'pending',null,2);
 insert into public.jobs values(1,2,null);
 insert into public.urgent_requests values(2,2,1);
 insert into public.trade_invoices values(1,2,1,'app',1,null),(2,2,1,'app',2,null),(3,3,1,'app',null,2);
 `);
 await db.exec(await fs.readFile(new URL('../supabase/migrations/20261226180250_authoritative_delivered_quote_status.sql',import.meta.url),'utf8'));
 const run=sql=>db.exec(sql),reject=async(sql,rx)=>assert.rejects(run(sql),rx);
 await run("update public.trade_quotes set status='accepted' where id=1");
 await reject("update public.trade_quotes set status='accepted' where id=2",/Only the customer decision/);
 await reject("update public.trade_quotes set status='declined' where id=2",/Only the customer decision/);
 await reject("update public.trade_quotes set description='changed' where id=2",/cannot be edited/);
 await reject("update public.trade_quotes set status='converted',invoice_id=1 where id=2",/customer must accept/);
 await run("update public.trade_customer_proposals set decision='accepted' where quote_id=2;update public.trade_quotes set status='accepted' where id=2");
 await reject("update public.trade_quotes set status='converted',invoice_id=1 where id=2",/job must be assigned/);
 await run("update public.jobs set accepted_tradesperson_id=1 where id=1");
 await reject("update public.trade_quotes set status='converted',invoice_id=2 where id=2",/job must be assigned/);
 await run("update public.trade_quotes set status='converted',invoice_id=1 where id=2");
 await reject("update public.trade_quotes set status='sent' where id=2",/converted quotation/);
 await run("update public.trade_customer_proposals set decision='changes_requested' where quote_id=3;update public.trade_quotes set status='sent' where id=3");
 await run("update public.trade_customer_proposals set decision='accepted' where quote_id=3;update public.trade_quotes set status='accepted' where id=3;update public.trade_quotes set status='converted',invoice_id=3 where id=3");
 const r=await db.query('select id,status,invoice_id from public.trade_quotes order by id');
 assert.deepEqual(r.rows,[{id:1,status:'accepted',invoice_id:null},{id:2,status:'converted',invoice_id:1},{id:3,status:'converted',invoice_id:3}]);
 console.log('Synthetic Postgres: external quote flow retained; pending customer cannot be marked accepted or declined; exact assigned normal/urgent quote conversion only; issued quote immutable.');
}finally{await db.close();}
