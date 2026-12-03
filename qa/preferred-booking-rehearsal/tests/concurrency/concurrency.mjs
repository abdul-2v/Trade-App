import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import pg from 'pg';
const fixtureRoot=new URL('../',import.meta.url).pathname;
const migrations=new URL('../../../../supabase/migrations/',import.meta.url).pathname;
const options={host:'127.0.0.1',port:Number(process.env.TEST_PG_PORT),password:process.env.TEST_PG_PASSWORD,user:'postgres',database:'postgres'};
assert.equal(options.host,'127.0.0.1');
assert(options.port>=1024 && options.port<=65535 && options.password?.length>=24,'Use the isolated test launcher');
const [setup,first,second]=[new pg.Client(options),new pg.Client(options),new pg.Client(options)];
const id=n=>`9b000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const start=new Date(Date.now()+3*86400e3);start.setUTCHours(10,0,0,0);
const end=new Date(+start+90*60000);
const sql='select public.tradarr_request_preferred_booking($1,$2,$3,$4,$5,$6,$7,$8,$9) id';
const booking=key=>[key,id(2),'Repair pipe','postcode','LE1 7RH',52.63,-1.13,start.toISOString(),end.toISOString()];
async function waiting(client){
 const timeout=Date.now()+3000;
 while(Date.now()<timeout){
  const r=await setup.query("select wait_event from pg_stat_activity where pid=$1",[client.processID]);
  if(r.rows[0]?.wait_event==='advisory')return;
  await new Promise(r=>setTimeout(r,15));
 }
 throw Error('Expected client to wait on the actual database advisory lock');
}
try{
 await Promise.all([setup.connect(),first.connect(),second.connect()]);
 const files=[...['fixtures.sql','existing-triggers.sql','existing-booking-slots.sql'].map(f=>fixtureRoot+f),
  migrations+(await fs.readdir(migrations)).find(f=>f.endsWith('_tradarr_atomic_preferred_booking.sql'))];
 for(const path of files) await setup.query(await fs.readFile(path,'utf8'));
 await setup.query(`alter table public.jobs add column appointment_id uuid;
 alter table public.trade_appointments add column title text,add column notes text,add column updated_at timestamptz,alter column id set default gen_random_uuid();
 create unique index trade_appointments_one_per_job on public.trade_appointments(job_id) where job_id is not null;`);
 await setup.query(await fs.readFile(new URL('./existing-acceptance.sql',import.meta.url),'utf8'));
 await setup.query("insert into public.tradesperson_profiles values ($1,'Plumber')",[id(2)]);
 await setup.query('insert into public.trade_availability values ($1,52.62,-1.13,10)',[id(2)]);
 for(const c of [first,second]){
  await c.query('set role authenticated');
  await c.query("select set_config('test.customer_id',$1,false)",[id(1)]);
  await c.query("set statement_timeout='7s'");
 }
 await first.query('begin');
 assert.equal((await first.query(sql,booking(id(3)))).rows[0].id,id(3));
 const overlap=second.query(sql,booking(id(3)));
 // Attach error handler immediately in case a regression fails early.
 overlap.catch(()=>{});
 await waiting(second);
 await first.query('commit');
 assert.equal((await overlap).rows[0].id,id(3));
 const counts=(await setup.query(`select (select count(*)::int from public.jobs) jobs,
 (select count(*)::int from public.job_locations) locations,(select count(*)::int from public.job_offers) offers`)).rows[0];
 assert.deepEqual(counts,{jobs:1,locations:1,offers:1});
 console.log('PASS Independent PostgreSQL sessions prove same-key concurrent retry waits, then returns the original single job, location and offer');

 // Two different requests for the same time are valid *pending* invitations.
 assert.equal((await second.query(sql,booking(id(4)))).rows[0].id,id(4));
 assert.equal((await setup.query('select count(*)::int n from public.trade_appointments')).rows[0].n,0);
 await Promise.all([first.query('reset role'),second.query('reset role')]);
 const approve="update public.jobs set status='accepted', accepted_tradesperson_id=$2 where id=$1";
 await first.query('begin');
 await first.query(approve,[id(3),id(2)]);
 const otherApproval=second.query(approve,[id(4),id(2)]);
 otherApproval.catch(()=>{});
 await waiting(second);
 await first.query('commit');
 await assert.rejects(otherApproval,{code:'23P01'});
 const comparison=(await setup.query('select j.status,a.id is not null has_appointment from public.jobs j left join public.trade_appointments a on a.job_id=j.id order by j.id')).rows;
 assert.deepEqual(comparison,[{status:'accepted',has_appointment:true},{status:'offered',has_appointment:false}]);
 console.log('PASS Existing diary trigger serializes overlapping confirmations; rejected confirmation leaves its invitation pending');
 console.log((await setup.query('show server_version')).rows[0]);
}finally{
 await Promise.allSettled([setup.end(),first.end(),second.end()]);
}
