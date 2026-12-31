import fixtures from './adminSandboxFixtures.json';
import type {JobStage} from './jobStageTools';

export type SandboxRole='customer'|'tradesperson';
export type SandboxView='jobs'|'inbox';
export type SandboxMessage={from:SandboxRole|'system';text:string;time:string};
export type SandboxJob={
 id:string;stage:string;title:string;trade:string;area:string;customer:string;business:string;
 summary:string;messages:SandboxMessage[];amountPence:number|null;depositPence?:number;
};
export type SandboxState={jobs:SandboxJob[];seen:Record<SandboxRole,Record<string,number>>};
export const sandboxStages=fixtures.stages;
const steps:Record<string,string[]> = fixtures.transitions;
export const stageName=(id:string)=>sandboxStages.find(item=>item.id===id)?.label||id.replace(/_/g,' ');
export const toExistingJobStage=(stage:string):JobStage=>({
 request:'posted',offered:'offer',proposed:'visit',visit_proposed:'visit','visit-proposed':'visit',
 inProgress:'in_progress',work:'in_progress','en-route':'en_route',complete:'completed',
} as Record<string,JobStage>)[stage]||stage as JobStage;
export const sandboxPacks=[{id:'mixed',label:'Mixed jobs',jobs:fixtures.jobs},...fixtures.packs];
export const sandboxPackId=(jobs:SandboxJob[])=>sandboxPacks.find(pack=>pack.jobs.length===jobs.length&&pack.jobs.every(seed=>jobs.some(job=>job.id===seed.id&&job.title===seed.title)))?.id||'mixed';
export const createSandboxPack=(id:string):SandboxState=>({
 jobs:((sandboxPacks.find(pack=>pack.id===id)?.jobs||fixtures.jobs) as SandboxJob[]).map(job=>({...job,messages:job.messages.map(message=>({...message}))})),
 seen:{customer:{},tradesperson:{}},
});
export const createSandbox=():SandboxState=>createSandboxPack('mixed');
export const jobGroup=(stage:string)=>{
 const normalized=toExistingJobStage(stage);
 return ['paid','cancelled','expired'].includes(normalized)?'past':
  ['posted','offer','quote','visit'].includes(normalized)?'offers':'active';
};
export function openingDescription(job:SandboxJob,role:SandboxRole){
 return role==='customer'?job.business:job.customer;
}
export function unreadCount(state:SandboxState,job:SandboxJob,role:SandboxRole){
 return job.messages.slice(state.seen[role][job.id]||0).filter(message=>message.from!==role).length;
}
export function markSandboxRead(state:SandboxState,id:string,role:SandboxRole):SandboxState{
 const job=state.jobs.find(row=>row.id===id);
 if(!job||state.seen[role][id]===job.messages.length)return state;
 return {...state,seen:{...state.seen,[role]:{...state.seen[role],[id]:job.messages.length}}};
}
export const canReplyInSandbox=(job:SandboxJob)=>!['cancelled','expired'].includes(toExistingJobStage(job.stage));
export function sendSandboxReply(state:SandboxState,id:string,role:SandboxRole,input:string,now:string):SandboxState{
 const text=input.trim();
 if(!text||text.length>1000||!state.jobs.some(job=>job.id===id&&canReplyInSandbox(job)))return state;
 return markSandboxRead({...state,jobs:state.jobs.map(job=>job.id===id?
  {...job,messages:[...job.messages,{from:role,text,time:now}]}:job)},id,role);
}
const actor:Partial<Record<JobStage,SandboxRole>>={
 offer:'tradesperson',quote:'tradesperson',visit:'tradesperson',booked:'customer',
 en_route:'tradesperson',arrived:'tradesperson',in_progress:'tradesperson',
 completed:'tradesperson',invoice:'tradesperson',paid:'customer',cancelled:'customer',
};
const transitionLabels:Partial<Record<JobStage,string>>={
 offer:'Send a test offer',quote:'Send a test quote',visit:'Propose a test visit',
 booked:'Confirm the test booking',en_route:'Mark on the way',arrived:'Mark arrived',
 in_progress:'Start work',completed:'Complete test work',invoice:'Issue a test invoice',
 paid:'Simulate payment',cancelled:'Cancel test job',expired:'Simulate expiry',
};
export function sandboxTransitions(stage:string,role:SandboxRole){
 if(['paid','cancelled','expired'].includes(toExistingJobStage(stage)))return [];
 return (steps[stage]||[]).filter(next=>{
  const normalized=toExistingJobStage(next);
  return normalized==='expired'?role==='tradesperson':actor[normalized]===role;
 }).map(next=>({next,label:transitionLabels[toExistingJobStage(next)]||stageName(next)}));
}
export function advanceSandboxJob(state:SandboxState,id:string,stage:string,to:string,role:SandboxRole,now:string):SandboxState{
 const job=state.jobs.find(row=>row.id===id);
 if(!job||stage!==job.stage||!sandboxTransitions(stage,role).some(step=>step.next===to))return state;
 return {...state,jobs:state.jobs.map(row=>row.id===id?
  {...job,stage:to,messages:[...job.messages,{from:'system',time:now,text:'Test status: '+stageName(to)}]}:row)};
}

// Startup visibility uses only the signed role; access is separately checked
// against the current trusted identity and AAL2 by TradarrAdminGateway.
export function sandboxStaffClaim(user:undefined|null|{id:string;app_metadata?:Record<string,unknown>},expectedId?:string){
 return user?.id==='a69fc047-498d-4c6e-9bcc-8b81e5c10b9d'&&(!expectedId||user.id===expectedId)&&user.app_metadata?.tradarr_staff===true;
}
