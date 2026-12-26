// Isolated synthetic Postgres fixture. Never connects to the production DB.
// Run with PGLITE_MODULE pointing to the installed PGlite module (or install locally).
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite();
const ids=['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003'];
const [a,b,c]=ids;
try{
 await db.exec(`
 create role anon;create role authenticated;create role service_role;
 create schema trade_private;
 create table public.tradarr_workspace_revision(user_id uuid primary key,revision bigint not null default 1,updated_at timestamptz default now());
 create function trade_private.tradarr_touch_workspace(p_user uuid) returns void language plpgsql security definer set search_path='' as $$
 begin insert into public.tradarr_workspace_revision(user_id) values(p_user)
 on conflict(user_id) do update set revision=tradarr_workspace_revision.revision+1,updated_at=now();end $$;
 create function trade_private.tradarr_touch_owner_workspace() returns trigger language plpgsql security definer set search_path='' as $$
 declare previous_uid uuid;next_uid uuid;uid uuid;
 begin
 if tg_op<>'INSERT' then previous_uid:=(to_jsonb(old)->>tg_argv[0])::uuid;end if;
 if tg_op<>'DELETE' then next_uid:=(to_jsonb(new)->>tg_argv[0])::uuid;end if;
 for uid in select distinct x from unnest(array[previous_uid,next_uid]) x where x is not null order by x loop
 perform trade_private.tradarr_touch_workspace(uid);end loop;return null;end $$;
 create table public.tradarr_auto_vehicles(id int primary key,owner_id uuid not null,data jsonb);
 create table public.tradarr_auto_records(id int primary key,owner_id uuid not null,data jsonb);
 create table public.tradarr_auto_reports(id int primary key,sender_id uuid,recipient_id uuid,body text);
 create table public.trade_appointments(id int primary key,tradesperson_id uuid,customer_id uuid,title text);
 `);
 const migration=await fs.readFile(new URL('../supabase/migrations/20261226175933_shared_workspace_realtime_invalidation.sql',import.meta.url),'utf8');
 await db.exec(migration);
 const counts=async()=>Object.fromEntries((await db.query('select user_id,revision from public.tradarr_workspace_revision order by user_id')).rows.map(x=>[x.user_id,Number(x.revision)]));
 await db.query("insert into public.tradarr_auto_vehicles values(1,$1,'{}')",[a]);
 await db.query("insert into public.tradarr_auto_records values(1,$1,'{}')",[a]);
 assert.deepEqual(await counts(),{[a]:2});
 await db.query("insert into public.tradarr_auto_reports values(1,$1,$2,'private report')",[a,b]);
 assert.deepEqual(await counts(),{[a]:3,[b]:1});
 await db.query("insert into public.trade_appointments values(1,$1,$2,'private appointment')",[b,a]);
 assert.deepEqual(await counts(),{[a]:4,[b]:2});
 await db.query("update public.trade_appointments set customer_id=$1 where id=1",[c]);
 assert.deepEqual(await counts(),{[a]:5,[b]:3,[c]:1});
 await db.query("delete from public.trade_appointments where id=1");
 assert.deepEqual(await counts(),{[a]:5,[b]:4,[c]:2});
 await db.query("insert into public.trade_appointments values(2,$1,null,'private appointment')",[a]);
 assert.deepEqual(await counts(),{[a]:6,[b]:4,[c]:2});
 await db.query("update public.trade_appointments set customer_id=$1 where id=2",[a]);
 assert.deepEqual(await counts(),{[a]:7,[b]:4,[c]:2});
 await db.query("delete from public.tradarr_auto_reports where id=1");
 assert.deepEqual(await counts(),{[a]:8,[b]:5,[c]:2});
 const privileges=await db.query("select has_function_privilege('anon','trade_private.tradarr_touch_participant_workspace()','EXECUTE') anon,has_function_privilege('authenticated','trade_private.tradarr_touch_participant_workspace()','EXECUTE') authenticated,has_function_privilege('service_role','trade_private.tradarr_touch_participant_workspace()','EXECUTE') service");
 assert.deepEqual(privileges.rows[0],{anon:false,authenticated:false,service:false});
 const columns=await db.query("select column_name from information_schema.columns where table_schema='public' and table_name='tradarr_workspace_revision' order by ordinal_position");
 assert.deepEqual(columns.rows.map(x=>x.column_name),['user_id','revision','updated_at']);
 console.log('Synthetic Postgres: vehicle ownership; report and appointment old/new participant invalidation; null/deduped participants; delete events; restricted privileges; no payload publication passed.');
}finally{await db.close();}
