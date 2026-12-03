import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const db=new PGlite();
const id=n=>`a1000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
try {
 for(const f of ['fixtures.sql','existing-reminders.sql'])
  await db.exec(await fs.readFile(new URL(f,import.meta.url),'utf8'));
 await db.query(`insert into public.jobs(id,customer_id,status,accepted_tradesperson_id,requested_end) values
 ($1,$8,'accepted',$9,now()+interval '25 hours'),
 ($2,$8,'cancelled',$9,now()+interval '2 hours'),
 ($3,$8,'offered',null,now()-interval '1 min'),
 ($4,$8,'offered',null,now()+interval '1 hour'),
 ($5,$8,'en_route',$9,now()+interval '2 hours'),
 ($6,$8,'arrived',$9,now()+interval '2 hours'),
 ($7,$8,'completed',$9,now()+interval '2 hours')`,[1,2,3,4,5,6,7,40,41].map(id));
 await db.query(`insert into public.trade_grid_requests values ($1,$3,'accepted'),($2,$3,'pending')`,[id(10),id(11),id(40)]);
 await db.query(`insert into public.trade_appointments values
 ($1,$10,now()+interval '24 hours',now()+interval '25 hours','scheduled',$11,null),
 ($2,$10,now()+interval '1 hour',now()+interval '2 hours','scheduled',$12,null),
 ($3,$10,now()+interval '1 hour',now()+interval '2 hours','scheduled',null,$13),
 ($4,$10,now()+interval '1 hour',now()+interval '2 hours','scheduled',null,$14),
 ($5,$10,now()+interval '75 minutes',now()+interval '2 hours','scheduled',null,null),
 ($6,$10,now()+interval '1 hour',now()+interval '2 hours','cancelled',null,null),
 ($7,$10,now()+interval '1 hour',now()+interval '2 hours','scheduled',$15,null),
 ($8,$10,now()+interval '1 hour',now()+interval '2 hours','scheduled',$16,null),
 ($9,$10,now()+interval '1 hour',now()+interval '2 hours','scheduled',$17,null)
 `,[20,21,22,23,24,25,26,27,28,41,1,2,10,11,5,6,7].map(id));
 await db.query(`insert into public.trade_suite_reminders values
 ($1,$2,'due',(now() at time zone 'Europe/London')::date),
 ($3,$2,'due',(now() at time zone 'Europe/London')::date+1),
 ($4,$2,'done',(now() at time zone 'Europe/London')::date-1)`,[30,41,31,32].map(id));
 await db.query('select trade_private.tradarr_send_appointment_reminders()');
 await db.query('select trade_private.tradarr_send_appointment_reminders()'); // overlap from a cron retry
 const records=(await db.query("select recipient_id,data->>'screen' as route,data->>'appointmentId' as appointment_id,data->>'reminderId' as reminder_id from public.tradarr_notifications order by 3,1")).rows;
 const confirmed=[20,22,26,27].flatMap(n=>[
  {recipient_id:id(40),route:'requests',appointment_id:id(n),reminder_id:null},
  {recipient_id:id(41),route:'tradeDiary',appointment_id:id(n),reminder_id:null}
 ]);
 assert.deepEqual(records,[...confirmed,{recipient_id:id(41),route:'tradeDiary',appointment_id:null,reminder_id:id(30)}]);
 const statuses=(await db.query('select status from public.jobs where id in ($1,$2) order by id',[id(3),id(4)])).rows;
 assert.deepEqual(statuses,[{status:'expired'},{status:'offered'}]);
 const hashes=(await db.query("select md5(pg_get_functiondef('trade_private.tradarr_send_appointment_reminders()'::regprocedure)) hash")).rows[0].hash;
 console.log('PASS Reminder generator: accepted job and Grid recipients, correct deep links, 24h/1h windows, excludes cancelled/ended/unaccepted/out-of-window, dedupes repeat cron, expires stale unaccepted job only.');
 console.log('Local production-style reminder function definition hash:',hashes);
} finally {await db.close()}
