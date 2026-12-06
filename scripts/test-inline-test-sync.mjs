import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {createInlineTestReplication as native} from '../lib/inlineTestReplication.mjs';

const fixtures=JSON.parse(readFileSync(new URL('../lib/adminSandboxFixtures.json',import.meta.url),'utf8'));
const stages=fixtures.stages;
const stageName=stage=>stages.find(s=>s.id===stage)?.label||stage;
const seeds=[{id:'mixed',jobs:fixtures.jobs},...fixtures.packs].flatMap(pack=>pack.jobs.map(job=>({...job,id:'inline-test:'+pack.id+':'+job.id})));
const target='inline-test:urgent:TEST-2002',route='inline-test:on-my-way:TEST-2005',duplicate='inline-test:mixed:TEST-2002';
const error=code=>({data:null,error:{code}});
const web=process.env.WEB_REPLICA?
 (await import(pathToFileURL(process.env.WEB_REPLICA).href)).createInlineTestReplication:native;
const get=(rep,id)=>rep.getSnapshot().jobs.find(job=>job.id===id);
const call=(data)=>({data,error:null});
const from=(snapshot,since)=>call({revision:snapshot.length,events:snapshot.slice(since)});
const ok=async promise=>assert.equal((await promise).ok,true);
const bad=async promise=>assert.equal((await promise).ok,false);

async function recovery(){
 let log=[];
 let dropped=true,blocked=true;
 let captured;
 const read=async since=>from(log,since);
 const phone=native({seeds,stageName,id:randomUUID,read,write:async input=>{
  if(captured)assert.deepEqual(input,captured);
  else captured=input;
  if(dropped){dropped=false;log=[{seq:1,id:input.p_id,version:1,change:input.p_change,operation:input.p_operation_id,time:new Date().toISOString()}];
   throw new Error('Dropped ack after commit');}
  return blocked?error('502'):call({applied:true,revision:log.length,events:log.slice(input.p_since)});
 }});
 assert(await phone.refresh());
 const payload={kind:'reply',role:'customer',body:'Keep this until confirmed'};
 await bad(phone.change(target,payload));
 await bad(phone.change(duplicate,payload));
 assert.equal(phone.getSnapshot().status,'offline');
 assert(!get(phone,target).messages.some(m=>m.text===payload.body));
 assert(await phone.refresh());
 await ok(phone.change(target,payload)); // Uses exact recovered receipt, no second write.
 assert.equal(get(phone,target).messages.filter(m=>m.text===payload.body).length,1);
 const oldPhone=native({seeds,stageName,id:randomUUID,read:async()=>error('PGRST202'),write:()=>assert.fail('Local preview attempted shared mutation')});
 assert.equal(await oldPhone.refresh(),false);
 assert.equal(oldPhone.getSnapshot().status,'local');
 await ok(oldPhone.change(target,payload));
 assert.match(oldPhone.getSnapshot().notice,/won’t sync/);
 assert(!get(phone,duplicate).messages.some(m=>m.text===payload.body));
 const deniedPhone=native({seeds,stageName,id:randomUUID,read:async()=>error('42501'),write:()=>assert.fail('MFA denial should prevent client write')});
 await deniedPhone.refresh();await bad(deniedPhone.change(target,payload));
 assert.equal(deniedPhone.getSnapshot().status,'denied');
 // No optimistic move on same-fixture stale write, and leave an explicit conflict.
 const stale=web({seeds,stageName,id:randomUUID,read:async()=>from([],0),write:async()=>call({applied:false,revision:1,events:log})});
 await stale.refresh();await bad(stale.change(target,{kind:'stage',stage:'booked'}));
 assert.equal(get(stale,target).stage,'offer');
 assert.match(stale.getSnapshot().notice,/changed on another device/);
}

await recovery();
console.log('PASS replica recovery, no duplicate reply after lost acknowledgement, local-only fallback, denied read-only and stale conflict.');

if(process.env.PGLITE_MODULE){
 const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
 const db=new PGlite();
 await db.exec(`
 create role anon; create role authenticated; create role service_role;
 create schema auth; create schema trade_private;
 create table auth.users(id uuid primary key,email_confirmed_at timestamptz,raw_app_meta_data jsonb);
 create table auth.sessions(id uuid primary key,user_id uuid,aal text,not_after timestamptz);
 create function auth.jwt() returns jsonb language sql stable as $$ select current_setting('request.jwt.claims',true)::jsonb $$;
 create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
 `);
 const load=name=>readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
 await db.exec(load('20261119235000_tradarr_admin_staff_requires_live_mfa_auth_session.sql'));
 await db.exec(load('20261205080651_tradarr_admin_sandbox_sync.sql'));
 await db.exec(load('20261206220000_tradarr_inline_test_sync.sql'));
 const a=randomUUID(),b=randomUUID(),c=randomUUID(),sa=randomUUID(),sb=randomUUID(),sc=randomUUID();
 await db.exec(`insert into auth.users values ('${a}', now(), '{"tradarr_staff":true}'),('${b}',now(),'{"tradarr_staff":true}'),('${c}',now(),'{}');
 insert into auth.sessions values ('${sa}','${a}','aal2',null),('${sb}','${b}','aal2',null),('${sc}','${c}','aal2',null);`);
 async function run(user,session,sql,params=[],{aal='aal2',role='authenticated'}={}){
  await db.exec('reset role; set role '+role);
  await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:user,session_id:session,aal,app_metadata:{tradarr_staff:true}})]);
  try{return call((await db.query(sql,params)).rows[0]?.value);}catch(e){return {data:null,error:e};}
 }
 const rawRead=(...args)=>run(...args.slice(0,2),'select public.tradarr_inline_test_read($1) as value',[args[2]],args[3]);
 const rawWrite=(acct,sess,{p_id,p_expected,p_operation_id,p_change,p_since},options)=>run(acct,sess,
  'select public.tradarr_inline_test_write($1,$2,$3,$4,$5) as value',[p_id,p_expected,p_operation_id,JSON.stringify(p_change),p_since],options);
 const create=(factory,acct,sess)=>factory({seeds,stageName,id:randomUUID,read:i=>rawRead(acct,sess,i),write:p=>rawWrite(acct,sess,p)});
 const desktop=create(web,a,sa),phone=create(native,a,sa),other=create(web,b,sb);
 await desktop.refresh();await phone.refresh();
 await ok(desktop.change(target,{kind:'stage',stage:'booked'}));
 await phone.refresh();assert.equal(get(phone,target).stage,'booked');
 assert.equal(get(phone,duplicate).stage,'offer');
 const body='The same synthetic reply appears after reload.';
 await ok(phone.change(target,{kind:'reply',role:'customer',body}));
 await desktop.refresh();
 assert.equal(get(desktop,target).messages.filter(m=>m.text===body).length,1);
 const newPhone=create(native,a,sa),newWeb=create(web,a,sa);
 await newPhone.refresh();await newWeb.refresh();
 assert.deepEqual(get(newPhone,target),get(newWeb,target));
 assert.equal(get(newWeb,target).stage,'booked');
 assert(get(newPhone,target).messages.some(m=>m.text===body));
 await ok(newPhone.change(route,{kind:'eta',minutes:23}));
 await newWeb.refresh();assert.equal(get(newWeb,route).etaMinutes,23);
 assert.equal(get(newWeb,route).stage,'en_route');
 await other.refresh();assert.equal(get(other,target).stage,'offer');
 assert(!get(other,target).messages.some(m=>m.text===body));
 const exact={p_expected:0,p_id:duplicate,p_operation_id:randomUUID(),p_change:{kind:'stage',stage:'booked'},p_since:3};
 assert.equal((await rawWrite(a,sa,exact)).data.applied,true);
 assert.equal((await rawWrite(a,sa,{...exact,p_operation_id:randomUUID()})).data.applied,false);
 assert.equal((await rawWrite(a,sa,{...exact,p_since:4})).data.applied,true);
 assert.equal((await rawWrite(a,sa,{...exact,p_change:{kind:'stage',stage:'cancelled'}})).error.code,'22023');
 const disallowed={...exact,p_operation_id:randomUUID(),p_expected:0,p_since:4};
 for(const fixture of ['real-job-id','inline-test:fake:TEST-2002','inline-test:urgent:TEST-2014'])
  assert.equal((await rawWrite(a,sa,{...disallowed,p_id:fixture})).error.code,'22023');
 assert.equal((await rawWrite(a,sa,{...disallowed,p_id:'inline-test:urgent:TEST-2012',p_change:{kind:'reply',role:'customer',body:'Unavailable'}})).error.code,'22023');
 assert.equal((await rawWrite(a,sa,{...disallowed,p_id:'inline-test:urgent:TEST-2005',p_change:{kind:'eta',minutes:241}})).error.code,'22023');
 assert.equal((await rawWrite(c,sc,disallowed)).error.code,'42501');
 assert.equal((await rawRead(a,sa,0,{aal:'aal1'})).error.code,'42501');
 assert.equal((await rawRead(a,sa,0,{role:'anon'})).error.code,'42501');
 assert.equal((await rawRead(a,randomUUID(),0)).error.code,'42501');
 assert.equal((await run(a,sa,'select * from trade_private.inline_test_events')).error.code,'42501');
 assert.deepEqual((await run(a,sa,'select public.tradarr_admin_sandbox_read() as value')).data,{revision:0,state:null});
 await db.exec(`reset role; delete from auth.sessions where id='${sa}'`);
 assert.equal((await rawRead(a,sa,0)).error.code,'42501');
 await db.close();
 console.log('PASS both replicas against isolated PostgreSQL: same fixture status web → phone, exact reply phone → web, full reload persistence, ETA, duplicate ID/ack, pack isolation, authorization and untouched standalone sandbox.');
}
