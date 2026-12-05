import {useCallback,useEffect,useMemo,useState} from 'react';
import {sandboxPacks,stageName,jobGroup,type SandboxJob,type SandboxRole} from './adminSandbox';
export type InlineJob=SandboxJob&{mode:'urgent'|'normal'|'route'|'street_run'|'opportunity';pack:string};
export const testId=(id?:string|null)=>typeof id==='string'&&id.startsWith('inline-test:');
const modeFor=(pack:string,index:number):InlineJob['mode']=>pack==='urgent'?'urgent':pack==='on-my-way'?'route':pack==='street-run'?'street_run':pack==='opportunities'?'opportunity':pack==='flexible'?'normal':(['urgent','normal','route','street_run'] as const)[index%4];
export function initialInlineJobs():InlineJob[]{return sandboxPacks.flatMap(pack=>pack.jobs.map((job,index)=>({...job,id:'inline-test:'+pack.id+':'+job.id,pack:pack.id,mode:modeFor(pack.id,index),messages:job.messages.map(m=>({...m}))}))) as InlineJob[]}
export const inlineStatus=(stage:string)=>({posted:'posted',offer:'offered',quote:'offered',visit:'offered',booked:'accepted',en_route:'en_route',arrived:'arrived',in_progress:'in_progress',completed:'completed',invoice:'completed',paid:'completed',cancelled:'cancelled',expired:'expired'} as Record<string,string>)[stage]||'posted';
export const inlineModeLabel=(job:InlineJob)=>job.mode==='urgent'?'Urgent':job.mode==='route'?'On My Way':job.mode==='street_run'?'Street Run':job.mode==='opportunity'?'Open opportunity':'Flexible booking';
export const inlineOffers=(rows:InlineJob[],urgent:boolean)=>rows.filter(j=>(j.mode==='urgent')===urgent).map((j,index)=>({offerId:j.id,offerStatus:jobGroup(j.stage)==='offers'?'offered':'accepted',distance:1.2+(index%7)*.6,eta:18,quotedPrice:j.amountPence==null?null:j.amountPence/100,routePrice:j.mode==='route'||j.mode==='street_run'?(j.amountPence==null?null:j.amountPence/100):null,detourMinutes:j.mode==='route'||j.mode==='street_run'?8:null,request:{id:j.id,trade:j.trade,issue:'[TEST] '+j.title,urgency:'Urgent',status:urgent&&j.stage==='booked'?'matched':inlineStatus(j.stage),job_mode:j.mode==='route'||j.mode==='street_run'?j.mode:'normal',timing:inlineModeLabel(j)+' · '+j.area,estimated_arrival_minutes:18,eta_updated_at:new Date().toISOString(),appointment_id:jobGroup(j.stage)==='active'?'test-appointment':null,requested_start:null,exactLocation:null,testJob:j}}));
export const inlineRequests=(rows:InlineJob[])=>rows.map(j=>({id:j.id,trade:j.trade,issue:'[TEST] '+j.title,urgency:inlineModeLabel(j),status:stageName(j.stage),source:'demo' as const,testJob:j}));
export type InlinePreview={enabled:boolean;jobs:InlineJob[];toggle:()=>void;advance:(id:string,stage:string)=>void;reply:(id:string,role:SandboxRole,body:string)=>void;decline:(id:string)=>void};
export function useInlinePreview(owner?:string):InlinePreview|undefined{
 const [state,setState]=useState<{owner?:string;enabled:boolean;jobs:InlineJob[]}>({enabled:true,jobs:[]});
 useEffect(()=>{setState({owner,enabled:true,jobs:owner?initialInlineJobs():[]})},[owner]);
 const toggle=useCallback(()=>setState(s=>s.owner===owner?{...s,enabled:!s.enabled}:s),[owner]);
 const advance=useCallback((id:string,stage:string)=>setState(s=>s.owner===owner&&s.enabled?{...s,jobs:s.jobs.map(j=>j.id===id?{...j,stage,messages:[...j.messages,{from:'system' as const,text:'Test status: '+stageName(stage),time:new Date().toISOString()}]}:j)}:s),[owner]);
 const reply=useCallback((id:string,role:SandboxRole,body:string)=>setState(s=>s.owner===owner&&s.enabled?{...s,jobs:s.jobs.map(j=>j.id===id&&!['cancelled','expired'].includes(j.stage)?{...j,messages:[...j.messages,{from:role,text:body,time:new Date().toISOString()}]}:j)}:s),[owner]);
 const decline=useCallback((id:string)=>advance(id,'cancelled'),[advance]);
 return useMemo(()=>owner&&state.owner===owner?{enabled:state.enabled,jobs:state.enabled?state.jobs:[],toggle,advance,reply,decline}:undefined,[owner,state,toggle,advance,reply,decline]);
}
