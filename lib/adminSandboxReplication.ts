import {createSandbox,sandboxStages,type SandboxJob,type SandboxState} from './adminSandbox';

export type SandboxWrite={p_expected_revision:number;p_state:{jobs:SandboxJob[]};p_operation_id:string};
export type SandboxSyncStatus='loading'|'ready'|'offline'|'denied';
type TransportResult={data:unknown;error:unknown};
type Transport={
 read:()=>PromiseLike<TransportResult>;
 write:(input:SandboxWrite)=>PromiseLike<TransportResult>;
 id:()=>string;
};
type Pending={input:SandboxWrite;onApplied?:()=>void};
type Snapshot={
 revision:number|null;jobs:SandboxJob[];status:SandboxSyncStatus;
 note:string;saving:boolean;pending:boolean;
};
type Authoritative={revision:number;jobs:SandboxJob[]};
const initialJobs=createSandbox().jobs;
const canonicalIds=new Set(initialJobs.map(item=>item.id));
const validStages=new Set(sandboxStages.map(item=>item.id));
const validActors=new Set(['customer','tradesperson','system']);
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const money=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
const text=(value:unknown):value is string=>typeof value==='string';
const pence=(value:unknown):value is number=>money(value)&&value<=999999999;
const MAX_THREAD=120;
const MAX_DOCUMENT_BYTES=262144;
// PostgreSQL JSONB inserts a space after commas and colons in its serialized
// form. Count the same structural spaces plus actual UTF-8, not UTF-16 units.
function jsonbByteSize(value:unknown):number{
 if(Array.isArray(value))return 2+Math.max(0,value.length-1)*2+value.reduce((size,item)=>size+jsonbByteSize(item),0);
 if(record(value)){
  const fields=Object.entries(value);
  return 2+Math.max(0,fields.length-1)*2+fields.reduce((size,[key,item])=>size+jsonbByteSize(key)+2+jsonbByteSize(item),0);
 }
 const json=JSON.stringify(value);
 let size=0;
 for(const glyph of json){
  const n=glyph.codePointAt(0)!;
  size+=n<=0x7f?1:n<=0x7ff?2:n<=0xffff?3:4;
 }
 return size;
}
function stateLimit(jobs:SandboxJob[]):string{
 if(jobs.some(row=>row.messages.length>MAX_THREAD))
  return 'This thread reached its 120-message limit. Your draft is still here. Reset the sandbox to start over.';
 if(jsonbByteSize({jobs})>MAX_DOCUMENT_BYTES)
  return 'This sandbox reached its storage limit. Your draft is still here. Reset the sandbox to start over.';
 return '';
}
function readSnapshot(data:unknown,allowInitial:boolean):Authoritative|null{
 if(!record(data)||!money(data.revision))return null;
 const revision=data.revision;
 if(data.state===null&&allowInitial&&revision===0)return {revision,jobs:createSandbox().jobs};
 if(!record(data.state)||revision===0||!Array.isArray(data.state.jobs)||data.state.jobs.length!==canonicalIds.size)return null;
 const jobs:SandboxJob[]=[];
 const seen=new Set<string>();
 for(const raw of data.state.jobs){
  if(!record(raw)||!text(raw.id)||!canonicalIds.has(raw.id)||seen.has(raw.id)||!text(raw.stage)||!validStages.has(raw.stage)
   ||!text(raw.title)||!text(raw.trade)||!text(raw.area)||!text(raw.customer)||!text(raw.business)||!text(raw.summary)
   ||(raw.amountPence!==null&&!pence(raw.amountPence))||(raw.depositPence!==undefined&&!pence(raw.depositPence))
   ||!Array.isArray(raw.messages)||raw.messages.length<1||raw.messages.length>MAX_THREAD)return null;
  const messages:SandboxJob['messages']=[];
  for(const entry of raw.messages){
   if(!record(entry)||!text(entry.from)||!validActors.has(entry.from)||!text(entry.text)||!entry.text.length||entry.text.length>2000||!text(entry.time))return null;
   messages.push({from:entry.from as SandboxJob['messages'][number]['from'],text:entry.text,time:entry.time});
  }
  seen.add(raw.id);
  jobs.push({id:raw.id,stage:raw.stage,title:raw.title,trade:raw.trade,area:raw.area,customer:raw.customer,
   business:raw.business,summary:raw.summary,messages,amountPence:raw.amountPence,
   ...(raw.depositPence!==undefined?{depositPence:raw.depositPence}:{})});
 }
 return {revision,jobs};
}
const code=(error:unknown)=>record(error)&&typeof error.code==='string'?error.code:'';
const deniedCode=(error:unknown)=>['42501','PGRST301','PGRST302','PGRST303','401','403'].includes(code(error));
const definiteWriteRejection=(error:unknown)=>['22023','23514','PGRST202','42883'].includes(code(error));

/**
 * A server snapshot is the only mutable authority. Never commit optimistically.
 * Retry a lost receipt with the exact same UUID, expected revision and payload.
 * A version check defeats stale poll responses; a synchronous mutation latch
 * prevents two rapid button taps from sending different requests.
 */
export function createSandboxReplication(io:Transport){
 let display:Snapshot={revision:null,jobs:[],status:'loading',note:'',saving:false,pending:false};
 const listeners=new Set<()=>void>();
 let readInFlight=false,epoch=0;
 let operation:Pending|null=null;
 const update=(patch:Partial<Snapshot>)=>{
  display={...display,...patch};
  for(const listener of listeners)listener();
 };
 const deny=()=>update({status:'denied',revision:null,jobs:[],
  note:'Shared sandbox access could not be verified. Reopen it and confirm your admin sign-in.'});
 const syncIssue=()=>update({status:'offline',
  note:operation?'Save not confirmed. Your draft is still here. Retry the same save.':'Could not sync with the website. Showing only the last confirmed state.'});
 const accept=(result:Authoritative,replace=false)=>{
  if(!replace&&display.revision!==null&&result.revision<display.revision)return;
  update({...result,status:'ready'});
 };
 async function refresh(){
  if(readInFlight||display.saving)return false;
  readInFlight=true;
  const version=epoch;
  try{
   const result=await io.read();
   if(version!==epoch)return false;
   if(result.error){
    if(deniedCode(result.error))deny();
    else if(['PGRST202','42883'].includes(code(result.error)))
     update({status:'offline',note:'Shared sandbox service is unavailable. Try again when setup is complete.'});
    else syncIssue();
    return false;
   }
   const next=readSnapshot(result.data,true);
   if(!next){syncIssue();return false;}
   const recoverableNotice=display.status!=='ready'&&!operation;
   accept(next);
   if(recoverableNotice)update({note:''});
   return true;
  }catch{
   if(version===epoch)syncIssue();
   return false;
  }finally{readInFlight=false;}
 }
 async function push(){
  const pending=operation;
  if(!pending||display.saving||display.status==='denied')return false;
  epoch++;
  update({saving:true,pending:true,note:''});
  try{
   const result=await io.write(pending.input);
   if(result.error){
    if(deniedCode(result.error)){deny();return false;}
    if(definiteWriteRejection(result.error)){
     operation=null;
     update({pending:false,note:'The save was rejected. Your draft is still here; refresh before trying again.'});
    }else syncIssue();
    return false;
   }
   const response=result.data;
   const authoritative=readSnapshot(response,record(response)&&response.applied===false);
   if(!record(response)||typeof response.applied!=='boolean'||!authoritative
    ||(response.applied&&authoritative.revision<pending.input.p_expected_revision+1)){
    syncIssue();return false;
   }
   operation=null;
   if(response.applied){try{pending.onApplied?.();}catch{/* UI cannot undo a confirmed server write. */}}
   accept(authoritative,!response.applied);
   update({pending:false,note:response.applied?'':'Changed on another device. Latest state loaded; review and retry. Your draft is still here.'});
   return response.applied;
  }catch{syncIssue();return false;}
  finally{update({saving:false});}
 }
 async function change(reduce:(state:SandboxState)=>SandboxState,onApplied?:()=>void){
  if(display.status!=='ready'||display.revision===null||operation||display.saving)return false;
  const previous:SandboxState={jobs:display.jobs,seen:{customer:{},tradesperson:{}}};
  const next=reduce(previous);
  if(next.jobs===previous.jobs)return false;
  const limit=stateLimit(next.jobs);
  if(limit){update({note:limit});return false;}
  // Copy the exact payload once; no local unread state or per-device draft is sent.
  const jobs=JSON.parse(JSON.stringify(next.jobs)) as SandboxJob[];
  operation={input:{p_expected_revision:display.revision,p_state:{jobs},p_operation_id:io.id()},onApplied};
  return push();
 }
 return {
  getSnapshot:()=>display,
  subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};},
  refresh,change,retry:push,
 };
}
export type SandboxReplication=ReturnType<typeof createSandboxReplication>;
