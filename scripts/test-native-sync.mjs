import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {confirmedWrite,createLatestRequest,createSingleFlight,makeClientWriteId,runOptionalWrite,sameInstant} from '../lib/confirmedWrite.mjs';
import {appendOlderMessages,applyMessageUpdate,coalesceAsyncWork,createConversationJournal,messageMatchesRetry} from '../lib/messageSync.mjs';

let lazyCalls=0;
const lazyWrite={then(resolve){lazyCalls++;resolve({error:null});}};
assert.equal(lazyCalls,0);
await runOptionalWrite(lazyWrite);
assert.equal(lazyCalls,1,'Lazy Supabase typing/read writes must attach a handler');
await runOptionalWrite({then(_resolve,reject){reject(Error('offline'));}});
const retryId=makeClientWriteId();
assert.match(retryId,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i);
const confirmed={id:retryId,job_id:'job-a',status:'accepted'};
const matchesBooking=row=>Boolean(row&&row.id===retryId&&row.job_id==='job-a'&&row.status==='accepted');
assert.equal(sameInstant('2027-04-12T09:00:00Z','2027-04-12T10:00:00+01:00'),true);
assert.equal(sameInstant('invalid','invalid'),false);
assert.equal(sameInstant('2027-04-12T09:00:00Z','2027-04-12T10:00:00Z'),false);
assert.deepEqual(await confirmedWrite({
 write:async()=>{throw new Error('Connection lost after commit');},
 verify:async()=>({data:confirmed,error:null}),matches:matchesBooking
}),confirmed);
assert.deepEqual(await confirmedWrite({
 write:async()=>({data:null,error:null}),
 verify:async()=>({data:confirmed,error:null}),matches:matchesBooking
}),confirmed,'Zero-row duplicate accept can verify the exact already accepted request');
await assert.rejects(confirmedWrite({
 write:async()=>({data:null,error:null}),
 verify:async()=>({data:{...confirmed,status:'declined'},error:null}),matches:matchesBooking
}),/not confirmed/i,'A competing decline cannot be shown as a success');
await assert.rejects(confirmedWrite({
 write:async()=>({data:null,error:{code:'42501'}}),
 verify:async()=>assert.fail('Do not turn a permissions error into a success'),
 matches:matchesBooking
}),e=>e?.code==='42501');
const latest=createLatestRequest(),firstLoad=latest.start(),latestLoad=latest.start();
assert.equal(firstLoad(),false);assert.equal(latestLoad(),true);
latest.invalidate();assert.equal(latestLoad(),false);
const flight=createSingleFlight(),release=flight.start();
assert.equal(flight.busy(),true);assert.equal(flight.start(),null,'Two taps in one render cannot start two writes');
release();const second=flight.start();release();assert.equal(flight.busy(),true);second();assert.equal(flight.busy(),false);

const date=id=>new Date(Date.UTC(2027,3,12,9,0,id)).toISOString();
const message=(id,overrides={})=>({id,conversation_id:'c1',sender_id:'sender',body:'Test '+id,
 client_token:retryId,attachment_path:null,attachment_mime:null,read_at:null,created_at:date(id),...overrides});
const sent=message(1,{body:'Visit file',attachment_path:'c1/sender/visit.pdf',attachment_mime:'application/pdf'});
for(const patch of [{body:'Wrong body'},{sender_id:'b'},{conversation_id:'c2'},{client_token:'other'},
 {attachment_path:'other.pdf'},{attachment_mime:'image/jpeg'}]){
 assert.equal(messageMatchesRetry({...sent,...patch},sent),false);
}
assert.equal(messageMatchesRetry(sent,sent),true);
const store=new Map();
let onlineDuringRead=false;
const send=()=>confirmedWrite({
 write:async()=>{
  if(store.has(retryId))return {data:null,error:{code:'23505'}};
  store.set(retryId,sent);
  throw new Error('connection lost after insert');
 },
 verify:async()=>{if(!onlineDuringRead)throw new Error('still offline');return {data:store.get(retryId),error:null};},
 matches:row=>messageMatchesRetry(row,sent),
});
await assert.rejects(send(),/connection lost after insert/);
onlineDuringRead=true;
assert.deepEqual(await send(),sent);
assert.equal(store.size,1,'The same draft token can recover delivery without inserting twice');

const journal=createConversationJournal();
journal.reset('c1');const emptyServerRead=journal.bookmark();
assert.equal(journal.push('c1','insert',sent),true);
assert.deepEqual(journal.reconcile(emptyServerRead,[sent],[]),[sent],
 'A realtime first message arriving after an empty REST snapshot cannot disappear');
const receiptRead=journal.bookmark();const receipt={...sent,read_at:date(2)};
assert.equal(journal.push('c1','update',receipt),true);
assert.equal(journal.reconcile(receiptRead,[receipt],[sent])[0].read_at,date(2));
assert.equal(applyMessageUpdate([receipt],'c1','insert',sent)[0].read_at,date(2),
 'A late send acknowledgement cannot erase a receipt');
assert.equal(journal.push('c1','insert',message(2,{conversation_id:'c2'})),false);
journal.reset('c2');
const c2=message(4,{conversation_id:'c2'});
assert.deepEqual(journal.reconcile(receiptRead,[c2],[sent]),[c2]);
assert.deepEqual(appendOlderMessages([message(3),message(4)],
 [message(1),message(2),message(2),message(3)],'c1',3).map(row=>row.id),[1,2,3,4]);
assert.deepEqual(appendOlderMessages([message(12),message(13)],[message(1),message(2)],'c1',3).map(row=>row.id),[12,13],
 'A delayed older page cannot stitch across a gap after reconnection');

const deferred=()=>{let resolve;const promise=new Promise(fn=>{resolve=fn;});return {promise,resolve};};
const firstStarted=deferred(),secondStarted=deferred(),releaseFirst=deferred();
let runs=0;
const refresh=coalesceAsyncWork(async()=>{
 runs++;
 if(runs===1){firstStarted.resolve();await releaseFirst.promise;}else secondStarted.resolve();
},1);
for(let i=0;i<50;i++)refresh.schedule();
await firstStarted.promise;
assert.equal(runs,1);
for(let i=0;i<50;i++)refresh.schedule();
releaseFirst.resolve();
await secondStarted.promise;
assert.equal(runs,2);
refresh.dispose();refresh.schedule();
await new Promise(resolve=>setTimeout(resolve,16));
assert.equal(runs,2,'Disposed refresh work does no further reads');

const app=readFileSync(new URL('../UnifiedMessagesScreen.tsx',import.meta.url),'utf8');
const appointments=readFileSync(new URL('../BookingReschedulePanel.tsx',import.meta.url),'utf8');
assert.ok(app.includes("setSendError('Message not confirmed."));
assert.ok(app.includes('onPress={requestCloseThread} disabled={busy}'));
assert.ok(app.includes("status==='SUBSCRIBED'&&AppState.currentState==='active'"));
assert.ok(app.includes('journalRef.current.reconcile(bookmark,previous,next)'));
assert.ok(app.includes("runOptionalWrite(supabase.from('conversation_typing').upsert"));
assert.ok(app.includes('thread.some(row=>messageMatchesRetry(row,pending))'));
const startup=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
assert.ok(startup.indexOf("runOptionalWrite(supabase.from('tradarr_notifications').update")<
 startup.indexOf("if(target.mode==='crew')"),'Crew notifications also dispatch the scoped read update');
assert.ok(app.includes("payload.new.kind==='message'")&&app.includes("filter:'recipient_id=eq.'+user.id"));
assert.ok(appointments.includes("key={props.jobId+':'+props.viewerId}")&&appointments.includes('writeFlight.current.start()'));
assert.ok(appointments.includes("status==='SUBSCRIBED'&&live.current")&&appointments.includes('sameInstant(start,currentStart)'));
console.log('PASS native delivery and reschedule reconciliation, scoped reconnect races and burst refresh');

await import("./test-trade-jobs-reconciliation.mjs");

await import('./test-native-auth-race.mjs');
