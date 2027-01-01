import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import * as quoteSignals from '../lib/jobQuoteSignals.mjs';
import * as jobsWorkspace from '../lib/jobsWorkspace.mjs';
import * as budget from '../lib/jobBudget.mjs';
import * as appointment from '../lib/jobAppointment.mjs';
import {withRequestDeadline} from '../lib/requestDeadline.mjs';

global.IS_REACT_ACT_ENVIRONMENT=true;
const {act,create}=TestRenderer;
const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const compile=code=>ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
const app=source('App.tsx');
const effect=app.slice(app.indexOf('    // A professional can still use the customer view'),app.indexOf('  }, [session?.user.id, mode]);',app.indexOf('    // A professional can still use the customer view')));
const labels=app.slice(app.indexOf('const dispatchStatusLabel'),app.indexOf('const C ='));
const row={id:'standard-exact',trade:'Plumbing',issue:'Replace tap — Isolate water — retain the sink.',timing:'Scheduled',job_mode:'normal',status:'accepted',created_at:'2026-12-06T09:00:00Z',requested_start:'2026-12-09T09:00:00Z',requested_end:'2026-12-09T10:00:00Z'};
const urgent={id:'urgent-exact',trade:'Electrical',issue:'Repair lighting',urgency:'ASAP',status:'matched',created_at:'2026-12-06T10:00:00Z'};
const makeResult=(data,error=null)=>({data,error});
let batches=[];
let batchIndex=0;
const taps=[],channels=[],readOwners=[],listeners=new Set(),writes=[];
const client={
 from(table){
  if(table==='urgent_requests') batchIndex+=1;
  const n=batchIndex-1;
  return {select(columns){if(table==='jobs')assert.match(columns,/appointment_id.*requested_start.*requested_end/);return this;},
   eq(key,id){readOwners.push([table,key,id]);return this;},
   order(key,options){assert.equal(key,'created_at');assert.equal(options.ascending,false);return batches[n][table];}};
 },
 channel(name){
  const ch={name,on(_event,config,changed){assert.match(config.filter,/^customer_id=eq\./);ch.changed=changed;return ch;},subscribe(status){ch.status=status;return ch;}};
  channels.push(ch);return ch;
 },removeChannel(ch){ch.removed=true;},
};
const foreground={addEventListener(_event,cb){listeners.add(cb);return {remove(){listeners.delete(cb)}}}};
function mountOwner(id){
 const retry={current:null};
 const values={...appointment,session:{user:{id}},mode:'customer',customerActivityRetry:retry,
  withRequestDeadline,supabase:client,AppState:foreground,setRequests(value){writes.push({owner:id,value});},
  setRequestsOwner(owner){assert.equal(id,owner);},setCustomerRequestsSyncError(error){taps.push({id,error});}};
 const cleanup=new Function(...Object.keys(values),compile(labels+effect))(...Object.values(values));
 return {retry,cleanup};
}
const defer=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};
const flush=()=>new Promise(r=>setImmediate(r));
const pending=defer();
batches.push({urgent_requests:makeResult([urgent]),jobs:pending.promise},
 {urgent_requests:makeResult([{...urgent,status:'en_route'}]),jobs:makeResult([{...row,appointment_id:'exact-link'}])},
 {urgent_requests:makeResult([urgent],{message:'offline'}),jobs:makeResult([])});
const first=mountOwner('customer-A');await flush();
channels[1].status('SUBSCRIBED');await flush();
assert.deepEqual(writes.at(-1).value.map(x=>[x.id,x.status,x.source]),[['urgent-exact','On the way','urgent'],['standard-exact','Booked','job']]);
pending.resolve(makeResult([row]));await flush();
assert.equal(writes.length,1,'The initial slow query cannot overwrite a newer website update.');
await first.retry.current();await flush();
assert.equal(taps.at(-1).error,true);
assert.equal(writes.length,1,'A read failure leaves last loaded jobs visible.');
const leaving=defer();
batches.push({urgent_requests:makeResult([urgent]),jobs:leaving.promise},
 {urgent_requests:makeResult([]),jobs:makeResult([row])},
 {urgent_requests:makeResult([]),jobs:makeResult([{...row,status:'cancelled'}])});
for(const cb of listeners)cb('active');await flush();
first.cleanup();
const next=mountOwner('customer-B');await flush();
assert.equal(writes.at(-1).value[0].status,'Visit to arrange');
leaving.resolve(makeResult([{...row,appointment_id:'wrong-owner'}]));await flush();
assert.equal(writes.at(-1).owner,'customer-B');
channels.at(-1).changed();await flush();
assert.equal(writes.at(-1).value[0].status,'Cancelled');
assert.deepEqual(readOwners.slice(-2),[['urgent_requests','customer_id','customer-B'],['jobs','customer_id','customer-B']]);
next.cleanup();assert.ok(channels.every(c=>c.removed));assert.equal(listeners.size,0);
assert.ok(!app.includes("lastCustomerActivity"),'Activity must not put a second urgent cache ahead of the owner snapshot');

let viewport={width:390,fontScale:1};
const rn=new Proxy({StyleSheet:{create:x=>x,absoluteFill:{}},useWindowDimensions:()=>viewport,Platform:{OS:'android'}},{get:(o,k)=>o[k]??String(k)});
const icons=new Proxy({},{get:(_,k)=>String(k)});
function mod(path,requires){
 const out={};
 new Function('exports','require',compile(source(path)))(out,id=>{assert.ok(id in requires,id);return requires[id]});
 return out;
}
const customerActivity=mod('lib/customerActivity.ts',{'./jobQuoteSignals.mjs':quoteSignals});
const workspace=mod('JobWorkspace.tsx',{
 react:React,'react-native':rn,'lucide-react-native':icons,'react-native-svg':{default:'Svg',Defs:'Defs',LinearGradient:'Gradient',Stop:'Stop',Rect:'Rect',Circle:'Circle',__esModule:true},
 './WorkAreaMapPreview':{default:()=>null,__esModule:true},'./lib/jobArtwork':{jobArtwork:()=>({uri:'fixture:job-art'})},
 './lib/customerActivity':customerActivity,'./theme':{theme:{colors:{ink:'#000',teal:'#147',proBackground:'#fff',darkTeal:'#147',muted:'#555'}}},
 './lib/adminSandbox':{stageName:s=>s==='booked'?'Booked':s},'./lib/jobStageTools':{},'./lib/inlineTestJobs':{},
 './lib/scheduling':{formatUKDateTime:v=>v},'./lib/jobAppointment.mjs':appointment,'./lib/jobQuoteSignals.mjs':quoteSignals,'./lib/jobBudget.mjs':budget,'./lib/jobsWorkspace.mjs':jobsWorkspace,
});
const offer={request:row,offerStatus:'accepted',offerId:'offer-A',distance:NaN,eta:NaN};
let tree;
const text=()=>tree.root.findAllByType('Text').flatMap(n=>n.children).filter(x=>typeof x==='string').join(' ');
const renderCard=(job,onOpen=()=>{},quoteCount=0)=>React.createElement(workspace.JobBoardCard,{job,urgent:false,onOpen,quoteCount});
let opened=0;
await act(async()=>{tree=create(renderCard(offer,()=>opened++));});
assert.match(text(),/Visit to arrange/);
assert.match(text(),/Preferred: 2026/);
assert.doesNotMatch(text(),/Isolate water|Booked/);
await act(async()=>tree.root.findByType('Pressable').props.onPress());
assert.equal(opened,1);
viewport={width:320,fontScale:1.5};
await act(async()=>tree.update(renderCard(offer)));
assert.equal(tree.root.findByType('Pressable').parent.props.style.width,'100%');
let savedTaps=0;
await act(async()=>tree.update(React.createElement(workspace.JobBoardCard,{job:offer,urgent:false,onOpen:()=>opened++,onSave:()=>savedTaps++,saved:true})));
const actions=tree.root.findAllByType('Pressable');assert.equal(actions.length,2);
await act(async()=>actions.find(n=>n.props.accessibilityLabel.startsWith('Remove saved job:')).props.onPress());
assert.equal(savedTaps,1);assert.equal(opened,1,'Saving must not open the job');
await act(async()=>tree.update(React.createElement(workspace.JobDetailOverview,{job:offer,urgent:false})));
assert.match(text(),/Isolate water — retain the sink/);
assert.match(text(),/no visit is confirmed yet/);
await act(async()=>tree.update(renderCard({...offer,request:{...row,appointment_id:'confirmed'}})));
assert.match(text(),/Booked/);
assert.doesNotMatch(text(),/Preferred:/);
assert.equal(workspace.jobStage({...offer,request:{...row,appointment_id:'broken',requested_end:row.requested_start}}),'arrange');
assert.equal(workspace.jobStage({...offer,request:urgent}),'matched');
assert.equal(workspace.jobArrival({...offer,eta:17,request:{...urgent,status:'en_route',estimated_arrival_minutes:45}},true),'~45 min');
assert.equal(workspace.jobArrival({...offer,eta:17,request:{...row,status:'en_route'}},false),null);
assert.equal(workspace.jobArrival({...offer,eta:17,request:{...row,status:'en_route',estimated_arrival_minutes:28}},false),'~28 min');
assert.equal(workspace.jobArrival({...offer,eta:17,request:{...urgent,status:'arrived',estimated_arrival_minutes:45}},true),null);

assert.equal(workspace.jobStage({...offer,request:{...row,testJob:{stage:'booked'}}}),'booked');
await act(async()=>tree.update(renderCard(offer,()=>{},1)));
assert.match(text(),/Quote awaiting reply/);
assert.match(text(),/Visit to arrange/,'A quote must not replace the appointment status');
await act(async()=>tree.update(React.createElement(workspace.CustomerActivityTile,{
 item:{id:row.id,issue:row.issue,trade:row.trade,status:'Booked',urgency:row.timing,quoteCount:2},onOpen(){} })));
assert.match(text(),/Review 2 pending quotes/);
assert.match(text(),/Booked/);
assert.equal(customerActivity.activityMatches('decision','Booked','Scheduled',2),true);
assert.equal(customerActivity.activityMatches('waiting','Searching','Urgent',1),false);
assert.equal(customerActivity.activityMatches('decision','Cancelled','Scheduled',2),false);

await act(async()=>tree.unmount());
console.log('PASS shared customer Activity ownership, Realtime/foreground latest-wins, stale/failure retry, exact trade post brief and honest booked versus preferred time.');
