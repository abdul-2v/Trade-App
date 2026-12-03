import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const db = new PGlite();
const local = url => fs.readFile(new URL(url, import.meta.url),'utf8');
const migration = (await fs.readdir(new URL('../../../supabase/migrations/',import.meta.url)))
  .find(name => name.endsWith('_tradarr_atomic_preferred_booking.sql'));
const id = n => `90000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const start = new Date(Date.now()+3*86400e3);
start.setUTCHours(10,0,0,0);
const ends = new Date(+start+90*60000);
const fn = 'select public.tradarr_request_preferred_booking($1,$2,$3,$4,$5,$6,$7,$8,$9) id';
const standard = [id(100),id(2),'Repair pipe','postcode','LE1 7RH',52.63461,-1.13482,start.toISOString(),ends.toISOString()];
const identity = async (uid, role='authenticated') => {
 await db.exec(`reset role; set role ${role}`);
 await db.query("select set_config('test.customer_id',$1,false)",[uid??'']);
};
const request = async args => (await db.query(fn,args)).rows[0].id;
const count = async key => {
 await db.exec('reset role');
 return (await db.query(`select
 (select count(*)::int from public.jobs where id=$1) jobs,
 (select count(*)::int from public.job_locations where job_id=$1) locations,
 (select count(*)::int from public.job_offers where job_id=$1) offers,
 (select count(*)::int from trade_private.tradarr_preferred_booking_receipts where request_id=$1) receipts,
 (select count(*)::int from public.trade_appointments) appointments
 `,[key])).rows[0];
};
const changed = (n,...pairs) => {
 const a=[...standard]; a[0]=id(n);
 for(const [i,value] of pairs) a[i]=value;
 return a;
};
try{
 for(const file of ['./fixtures.sql','./existing-triggers.sql','./existing-booking-slots.sql','../../../supabase/migrations/'+migration])
  await db.exec(await local(file));
 await db.query("insert into public.tradesperson_profiles values ($1,'Plumber'),($2,'Plumber')",[id(2),id(6)]);
 await db.query('insert into public.trade_availability values ($1,52.62,-1.13,10),($2,51.506,-0.126,10)',[id(2),id(6)]);

 await identity(null,'anon');
 await assert.rejects(request(standard),{code:'42501'});
 await identity(null);
 await assert.rejects(request(standard),{code:'42501'});
 await identity(id(3));
 await assert.rejects(request(standard),{code:'42501'});

 await identity(id(1));
 assert.equal(await request(standard),id(100));
 assert.equal(await request([...standard.slice(0,4),' le17rh ',...standard.slice(5)]),id(100));
 await assert.rejects(request(changed(100,[2,'Changed repair'])),{code:'22023'});
 assert.deepEqual(await count(id(100)),{jobs:1,locations:1,offers:1,receipts:1,appointments:0});
 const detail=(await db.query(`select j.customer_id,j.status,j.location_label,j.latitude,p.address_label,p.latitude as precise,o.tradesperson_id
 from public.jobs j join public.job_locations p on p.job_id=j.id join public.job_offers o on o.job_id=j.id where j.id=$1`,[id(100)])).rows[0];
 assert.deepEqual(detail,{customer_id:id(1),status:'offered',location_label:'Customer postcode area LE1',latitude:52.63,address_label:'LE1 7RH',precise:52.63461,tradesperson_id:id(2)});
 console.log('PASS Atomic pending request and single invitation; coarsened public location; normalized idempotent replay');

 await identity(id(10));
 await assert.rejects(request(standard),{code:'22023'});
 assert.equal((await db.query('select count(*)::int n from trade_private.tradarr_preferred_booking_receipts')).rows[0].n,0);
 await identity(id(1));
 for(const n of [1,3,4,5])
  await assert.rejects(request(changed(101,[1,id(n)])),{code:'42501'});
 await assert.rejects(request(changed(101,[1,id(6)])),{code:'22023'});
 await assert.rejects(request(changed(101,[8,new Date(+start+61*60000).toISOString()])),{code:'22023'});
 await assert.rejects(request(changed(101,[4,'x'])),{code:'22023'});
 await assert.rejects(request(changed(101,[3,'phone'])),{code:'22023'});
 console.log('PASS Auth, ownership, blocked/suspended/paused/self, area and canonical request validation');

 await db.query("select set_config('test.reject_offer','yes',false)");
 await assert.rejects(request(changed(102)),{code:'23514'});
 assert.deepEqual(await count(id(102)),{jobs:0,locations:0,offers:0,receipts:0,appointments:0});
 await identity(id(1));
 await db.query("select set_config('test.reject_offer','no',false)");
 assert.equal(await request(changed(102,[3,'phone'],[4,null])),id(102));
 console.log('PASS Failure during offer insert rolled back all records; same request key can be retried cleanly');

 await db.exec('reset role');
 const weekDay = start.getUTCDay(); // UTC morning in fixture falls on same UK day.
 await db.query("insert into public.trade_working_hours values ($1,$2,true,'08:00','18:00')",[id(2),weekDay]);
 await db.query("insert into public.trade_appointments values ($1,$2,$3,$4,'scheduled')",[id(901),id(2),standard[7],standard[8]]);
 await identity(id(1));
 await assert.rejects(request(changed(103)),{code:'23P01'});
 // The original committed request is still retrievable after that slot became occupied.
 assert.equal(await request(standard),id(100));
 assert.deepEqual(await count(id(103)),{jobs:0,locations:0,offers:0,receipts:0,appointments:1});
 await identity(id(1));
 assert.equal(await request(changed(104,[7,ends.toISOString()],[8,new Date(+ends+90*60000).toISOString()])),id(104));
 console.log('PASS Advertised slot conflicts rejected, back-to-back windows allowed, committed retries survive slot changes');
}finally{await db.close()}
