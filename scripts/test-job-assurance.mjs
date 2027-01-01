import assert from 'node:assert/strict';
import {scopeDraft,scopeImpact,handoverDraft,serverAllocatedReceipt} from '../lib/jobAssuranceIntelligence.mjs';
import {jobAssuranceRepository} from '../lib/jobAssuranceRepo.mjs';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),m}};
const draft=scopeDraft({title:'Replace pipe',details:'Additional damaged pipe needs replacement',amount:'-14.99',minutes:'45'});
assert.equal(draft.amount_delta_pence,-1499);
for(const amount of ['','1.001','1e2','Infinity','1000000.01'])assert.throws(()=>scopeDraft({title:'Replace pipe',details:'Additional damaged pipe needs replacement',amount,minutes:'0'}));
for(const minutes of ['','-1','1.5','1e2','10081'])assert.throws(()=>scopeDraft({title:'Replace pipe',details:'Additional damaged pipe needs replacement',amount:'0',minutes}));
assert.deepEqual(scopeImpact([{status:'approved',amount_delta_pence:1234,extra_minutes:20},{status:'approved',amount_delta_pence:-100,extra_minutes:0},{status:'pending',amount_delta_pence:4000,extra_minutes:90},{status:'declined',amount_delta_pence:9000,extra_minutes:100},{status:'approved',amount_delta_pence:null,extra_minutes:60}]),{approvedPence:1134,approvedMinutes:20,pendingPence:4000,pendingMinutes:90,approved:2,pending:1,declined:1,withdrawn:0,review:1});
const hd=handoverDraft({summary:'Replaced pipes and cleaned the area',tested:false,tidy:true,briefed:false,outstanding:'Waiting for part',aftercare:'Contact if concerned'});
assert.equal(hd.tested_where_applicable,false);
assert.throws(()=>handoverDraft({summary:'Short'}));
let rows=[],calls=0;
const receiptStorage=storage(),readMatching=async()=>rows,invoke=async()=>{calls++;throw Error('lost network')};
await assert.rejects(serverAllocatedReceipt({storage:receiptStorage,key:'one',readMatching,invoke}),/not confirmed/i);
await assert.rejects(serverAllocatedReceipt({storage:receiptStorage,key:'one',readMatching,invoke}),/nothing new was sent/i);
assert.equal(calls,1);
rows=[{id:'later'}];
assert.equal((await serverAllocatedReceipt({storage:receiptStorage,key:'one',readMatching,invoke})).id,'later');assert.equal(calls,1);
rows=[{id:'historical'}];
await assert.rejects(serverAllocatedReceipt({storage:receiptStorage,key:'two',readMatching,invoke}),/not confirmed/i);
rows.push({id:'new-1'},{id:'new-2'});
await assert.rejects(serverAllocatedReceipt({storage:receiptStorage,key:'two',readMatching,invoke}),/More than one/);
assert.equal(calls,2);
const J={id:'job1',customer_id:'customer',accepted_tradesperson_id:'trade',status:'in_progress'};
const S='tradarr_scope_changes',H='tradarr_job_handovers',U='tradarr_handover_updates';
const table={jobs:[J], [S]:[],[H]:[],[U]:[]};
const files=new Map(),counts={rpc:0,uploads:0,deleted:0};
let owner='trade',n=0, loseRpc=false,uncertainMessage=false;
function builder(t){let rows=table[t],single=false,max=Infinity;return {select(){return this},eq(k,v){rows=rows.filter(r=>r[k]===v);return this},is(k,v){return this.eq(k,v)},limit(v){max=v;return this},maybeSingle(){single=true;return this},then(resolve){return Promise.resolve({data:single?(rows[0]??null):rows.slice(0,max),error:null}).then(resolve)}}}
const api={auth:{getUser:async()=>({data:{user:{id:owner}},error:null})},from:builder,storage:{from:()=>({exists:async p=>({data:files.has(p),error:null}),upload:async(p,b)=>{counts.uploads++;files.set(p,b);throw Error('upload ACK lost')},remove:async()=>{counts.deleted++;throw Error('never delete')},createSignedUrl:async p=>({data:{signedUrl:'https://unit.test/'+p},error:null})})},rpc:async(name,p)=>{
 counts.rpc++;let id='row'+(++n);const identity={job_id:J.id,customer_id:J.customer_id,tradesperson_id:J.accepted_tradesperson_id};
 if(name==='tradarr_scope_propose'){table[S].push({id,...identity,title:p.p_title,details:p.p_details,amount_delta_pence:p.p_amount_delta_pence,extra_minutes:p.p_extra_minutes,status:'pending',customer_note:null});}
 if(name==='tradarr_scope_decide'){const r=table[S].find(r=>r.id===p.p_id);r.status=p.p_decision;r.customer_note=p.p_customer_note||null;id=r.id;}
 if(name==='tradarr_finishproof_submit'){table[H].push({id,...identity,work_summary:p.p_summary,tested_where_applicable:p.p_tested,site_left_tidy:p.p_tidy,customer_briefed:p.p_briefed,outstanding_items:p.p_outstanding,aftercare_notes:p.p_aftercare,photo_paths:p.p_photo_paths,status:'awaiting_customer'});}
 if(name==='tradarr_finishproof_respond'){const r=table[H].find(r=>r.id===p.p_id);r.status=p.p_decision;r.responded_at='2027-01-01T03:00:00Z';if(p.p_note)table[U].push({id:'response',handover_id:r.id,author_id:owner,body:p.p_note,created_at:r.responded_at});id=r.id;}
 if(name==='tradarr_finishproof_message'){if(uncertainMessage)throw Error('connection lost before visibility');table[U].push({id,handover_id:p.p_id,author_id:owner,body:p.p_body});}
 if(loseRpc)throw Error('response lost after commit');return {data:id,error:null};
}};
const local=storage(),trade=jobAssuranceRepository(api,local,'tradesperson','trade');
loseRpc=true;
const proposal=await trade.propose({...J},draft);
assert.equal(proposal.amount_delta_pence,-1499);assert.equal(counts.rpc,1);
owner='customer';const customer=jobAssuranceRepository(api,local,'customer','customer');
await assert.rejects(trade.propose({...J},draft),/account has changed/);
await assert.rejects(customer.propose({...J},draft),/participants changed/);
const decided=await customer.decide({...J},proposal,'approved','Please proceed');assert.equal(decided.status,'approved');
assert.equal((await customer.decide({...J},proposal,'approved','Please proceed')).id,proposal.id);
assert.equal(counts.rpc,2);
await assert.rejects(customer.decide({...J},proposal,'declined','No'),/different decision/);
owner='trade';J.status='completed';
const pic={mime:'image/png',bytes:Uint8Array.from([137,80,78,71,13,10,26,10])};
const handover=await trade.submit({...J},hd,[pic]);
assert.equal(handover.photo_paths.length,1);assert.equal(counts.uploads,1);assert.equal(counts.deleted,0);assert.equal(counts.rpc,3);
// Retry while the local receipt itself remained available: exact handover is authoritative.
// A later new draft with different stable paths cannot overwrite an existing handover.
await assert.rejects(trade.submit({...J},{...hd,work_summary:'Different summary for this job'},[pic]),/another handover/);
assert.equal(counts.uploads,1);
owner='customer';const response=await customer.respond({...J},handover,'followup_requested','Please check remaining part');
assert.equal(response.verifiedNote,'Please check remaining part');assert.equal(counts.rpc,4);
assert.equal((await customer.respond({...J},handover,'followup_requested','Please check remaining part')).status,'followup_requested');assert.equal(counts.rpc,4);
assert.match(await customer.photo({...J},handover,handover.photo_paths[0]),/^https:/);
await assert.rejects(customer.photo({...J},handover,'other/job/photo.jpg'),/participants changed/);
uncertainMessage=true;
await assert.rejects(customer.message({...J},handover,'When can you return?'),/not confirmed/i);
await assert.rejects(customer.message({...J},handover,'When can you return?'),/nothing new was sent/i);assert.equal(counts.rpc,5);
table[U].push({id:'late-ack',handover_id:handover.id,author_id:'customer',body:'When can you return?'});
assert.equal((await customer.message({...J},handover,'When can you return?')).id,'late-ack');assert.equal(counts.rpc,5);
const src=(await import('node:fs/promises')).readFile;
const screen=await src(new URL('../TradarrJobAssuranceScreen.tsx',import.meta.url),'utf8');
assert.match(screen,/selectJob\(job.id\)/);assert.match(screen,/Discard and switch/);assert.match(screen,/sameContext\(snapshot\)/);assert.match(screen,/useWorkspaceRefresh\(uid/);assert.match(screen,/not an updated invoice or payment balance/);
assert.doesNotMatch(screen,/\.remove\(uploaded\)/);
console.log('ScopeGuard / FinishProof: exact price/time, job-specific drafts, role preflights, decisions, private photo and ambiguous acknowledgements passed.');
