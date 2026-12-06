// Keep byte-identical with the website implementation. Only synthetic fixture
// changes enter this adapter; real jobs, messages and uploads stay separate.
const validStages=new Set(['booked','en_route','arrived','in_progress','completed','cancelled']);
const roles=new Set(['customer','tradesperson']);
const isRecord=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const missing=err=>['PGRST202','42883'].includes(err?.code);
const denied=err=>['42501','PGRST301','PGRST302',401,403,'401','403'].includes(err?.code);
const rejected=err=>['22023','54000'].includes(err?.code);
const sameChange=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const minutesCheck=minutes=>Number.isInteger(minutes)&&minutes>=1&&minutes<=240;
function clean(change){
 if(!isRecord(change))return null;
 if(change.kind==='stage'&&validStages.has(change.stage))return {kind:'stage',stage:change.stage};
 if(change.kind==='eta'&&minutesCheck(change.minutes))return {kind:'eta',minutes:change.minutes};
 if(change.kind==='reply'&&roles.has(change.role)&&typeof change.body==='string'){
  const body=change.body.trim();
  if(body&&[...body].length<=1000)return {kind:'reply',role:change.role,body};
 }
 return null;
}
function apply(job,change,time,stageName){
 if(change.kind==='reply')return ['cancelled','expired'].includes(job.stage)?null:
  {...job,messages:[...job.messages,{from:change.role,text:change.body,time}]};
 if(change.kind==='eta')return ['booked','en_route'].includes(job.stage)?
  {...job,stage:'en_route',etaMinutes:change.minutes,messages:[...job.messages,{from:'system',text:'Test arrival estimate: '+change.minutes+' minutes',time}]}:null;
 const next=change.stage;
 const allowed=(['posted','offer','quote','visit'].includes(job.stage)&&['booked','cancelled'].includes(next))||
  (job.stage==='booked'&&next==='en_route')||(job.stage==='en_route'&&next==='arrived')||
  (job.stage==='arrived'&&['in_progress','completed'].includes(next))||(job.stage==='in_progress'&&next==='completed');
 return allowed?{...job,stage:next,messages:[...job.messages,{from:'system',text:'Test status: '+stageName(next),time}]}:null;
}
const notices={
 loading:'Connecting private test data…',
 ready:'Confirmed test changes sync to the other device.',
 local:'Test-only local preview. Changes won’t sync or survive reload.',
 denied:'Test data is read-only. Verify in the Administrator gateway, then return.',
 offline:'Couldn’t refresh test data. Showing the last confirmed changes.',
 unsure:'Test change not confirmed. Retry the same action before sending another.',
 conflict:'This test job changed on another device. Latest details loaded; review and retry.',
 rejected:'This test action is no longer available. Review the current stage.',
 limit:'Private test data reached its storage limit. No change saved.',
 busy:'A test change is still being confirmed.',
 invalid:'This test action is no longer available.',
};
export function createInlineTestReplication({seeds,stageName,read,write,id,now=()=>new Date().toISOString()}){
 let shared=new Map(seeds.map(job=>[job.id,job]));
 let versions=new Map();
 let local=new Map(shared);
 let revision=0,epoch=0,reading=false,pending=null,recovered=null,connected=false;
 let view={jobs:seeds,status:'loading',notice:notices.loading,saving:false};
 const handlers=new Set();
 const update=patch=>{
  if(Object.entries(patch).every(([key,value])=>view[key]===value))return;
  view={...view,...patch};
  for(const fn of handlers)fn();
 };
 const status=(value,notice=notices[value])=>update({status:value,notice});
 const resetDenied=()=>{
  shared=new Map(seeds.map(job=>[job.id,job]));
  versions=new Map(); revision=0; recovered=null;
  update({jobs:seeds,status:'denied',notice:notices.denied});
 };
 const settle=(data,base)=>{
  if(!isRecord(data)||!Number.isSafeInteger(data.revision)||data.revision<base||data.revision>1024||
     revision!==base||!Array.isArray(data.events)||data.events.length!==data.revision-base)return false;
  const jobs=new Map(shared),v=new Map(versions);
  let exact=null;
  for(let i=0;i<data.events.length;i++){
   const event=data.events[i];
   if(!isRecord(event)||event.seq!==base+i+1||event.version!==(v.get(event.id)||0)+1||event.version>64||
      typeof event.time!=='string'||!Number.isFinite(Date.parse(event.time)))return false;
   const current=jobs.get(event.id),change=clean(event.change);
   const next=current&&change?apply(current,change,event.time,stageName):null;
   if(!next)return false;
   if(pending&&event.operation===pending.p_operation_id&&event.version===pending.p_expected+1&&
      event.id===pending.p_id&&sameChange(change,pending.p_change))exact=pending;
   jobs.set(event.id,next);v.set(event.id,event.version);
  }
  shared=jobs;versions=v;revision=data.revision;connected=true;
  if(exact&&!view.saving){recovered=exact;pending=null;}
  // Polls without a change retain row identity.
  update({jobs:data.events.length||view.status==='local'||view.status==='denied'?[...jobs.values()]:view.jobs,status:'ready',
   notice:pending?notices.unsure:view.status==='ready'?view.notice:notices.ready});
  return true;
 };
 const errorResult=(message=notices.invalid)=>({ok:false,message});
 async function refresh(){
  if(reading||view.saving)return false;
  reading=true;
  const ticket=epoch,base=revision;
  try{
   const result=await read(base);
   if(ticket!==epoch)return false;
   if(denied(result.error)){resetDenied();return false;}
   if(missing(result.error)&&!connected&&!pending){
    update({status:'local',jobs:[...local.values()],notice:notices.local});return false;
   }
   if(result.error||!settle(result.data,base)){status('offline',pending?notices.unsure:notices.offline);return false;}
   return true;
  }catch{
   if(ticket===epoch)status('offline',pending?notices.unsure:notices.offline);
   return false;
  }finally{reading=false;}
 }
 async function change(idValue,input){
  const payload=clean(input);
  if(!payload)return errorResult(input?.kind==='reply'?'Keep test replies under 1,000 characters.':notices.invalid);
  if(view.saving)return errorResult(notices.busy);
  if(recovered){
   const retry=recovered;
   recovered=null;
   if(retry.p_id===idValue&&sameChange(retry.p_change,payload))return {ok:true,message:''};
  }
  if(view.status==='denied'||view.status==='loading')return errorResult(view.notice);
  if(view.status==='local'){
   const current=local.get(idValue);
   const next=current&&apply(current,payload,now(),stageName);
   if(!next)return errorResult(notices.invalid);
   if(next.messages.length>72)return errorResult(notices.limit);
   local.set(idValue,next);epoch++;
   update({jobs:[...local.values()]});return {ok:true,message:notices.local};
  }
  if(pending){
   if(pending.p_id!==idValue||!sameChange(pending.p_change,payload))return errorResult(notices.unsure);
  }else{
   if(view.status!=='ready')return errorResult(view.notice);
   const current=shared.get(idValue);
   if(!current||!apply(current,payload,now(),stageName))return errorResult(notices.invalid);
   pending={p_id:idValue,p_expected:versions.get(idValue)||0,p_operation_id:id(),p_change:payload};
  }
  epoch++;
  update({saving:true});
  const base=revision;
  try{
   const result=await write({...pending,p_since:base});
   if(denied(result.error)){resetDenied();return errorResult(notices.denied);}
   if(rejected(result.error)){
    pending=null;
    const failure=result.error.code==='54000'?notices.limit:notices.rejected;
    update({notice:failure});return errorResult(failure);
   }
   if(result.error||typeof result.data?.applied!=='boolean'||!settle(result.data,base)){
    status('offline',notices.unsure);return errorResult(notices.unsure);
   }
   pending=null;
   if(!result.data.applied){update({notice:notices.conflict});return errorResult(notices.conflict);}
   update({notice:notices.ready});
   return {ok:true,message:''};
  }catch{status('offline',notices.unsure);return errorResult(notices.unsure);}
  finally{update({saving:false});}
 }
 return {getSnapshot:()=>view,subscribe(fn){handlers.add(fn);return ()=>{handlers.delete(fn);};},refresh,change};
}
