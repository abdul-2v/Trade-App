import {documentPricePence,civilDocumentDate,offsetDocumentDate,ukDocumentToday} from './documentMoney.mjs';
const list=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='string'?v.trim():'';
const workDay=(d,today)=>civilDocumentDate(d)&&d<=today;
const hoursPence=v=>{const n=documentPricePence(v,2400);return n!==null&&n>0?n:null;};
const ratePence=v=>documentPricePence(v,1000000);
const noRate=v=>v==null||typeof v==='string'&&!v.trim();
export const crewPeriodStart=(today,period)=>period==='week'?offsetDocumentDate(today,-6):period==='month'?offsetDocumentDate(today,-29):'';
export function crewHoursSummary(logs,applications,today,from='',to=''){
 const appMap=new Map(),appConflicts=new Set();
 for(const a of list(applications)){if(!a?.id||!a.worker_id)continue;if(appMap.has(a.id)&&appMap.get(a.id)!==a.worker_id)appConflicts.add(a.id);else appMap.set(a.id,a.worker_id);}
 const byId=new Map(),conflicts=new Set(),issues=[],groups=new Map(),workers=new Map();
 let anonymous=0;
 for(const r of list(logs)){
  if(!r?.id){issues.push({id:'missing-'+(++anonymous),reason:'Missing log identifier'});continue;}
  const hash=JSON.stringify([r.application_id,r.worked_on,hoursPence(r.hours)??('invalid:'+String(r.hours)),ratePence(r.hourly_cost)??(noRate(r.hourly_cost)?'missing':'invalid:'+String(r.hourly_cost)),text(r.note)]);
  if(byId.has(r.id)){if(byId.get(r.id).hash!==hash)conflicts.add(r.id);continue;}
  byId.set(r.id,{row:r,hash});
 }
 const visible=[],valid=[];
 for(const {row:r} of byId.values()){
  if(!workDay(r.worked_on,today)){if(!from)visible.push(r);issues.push({id:r.id,reason:'Invalid actual work date'});continue;}
  if(from&&r.worked_on<from||to&&r.worked_on>to)continue;
  visible.push(r);
  const h=hoursPence(r.hours),worker=appMap.get(r.application_id);
  if(conflicts.has(r.id)||h===null||!worker||appConflicts.has(r.application_id)){issues.push({id:r.id,reason:conflicts.has(r.id)?'Conflicting duplicate log':h===null?'Invalid worked hours':'Worker or application could not be reconciled'});continue;}
  const dayKey=JSON.stringify([worker,r.worked_on]),entry={row:r,worker,h,rate:ratePence(r.hourly_cost)},group=groups.get(dayKey)||{worker,date:r.worked_on,hundredths:0,entries:[]};group.hundredths+=h;group.entries.push(entry);groups.set(dayKey,group);
 }
 const dailyViolations=[];let hoursHundredths=0,costPence=0,missingRates=0;
 for(const group of groups.values()){
  if(group.hundredths>2400){dailyViolations.push({workerId:group.worker,date:group.date,hours:group.hundredths/100});for(const e of group.entries)issues.push({id:e.row.id,reason:'Worker-day exceeds 24 hours across assignments'});continue;}
  for(const e of group.entries){
   const cost=e.rate===null?null:Math.round(e.h*e.rate/100);
   hoursHundredths+=e.h;if(cost===null){missingRates++;if(!noRate(e.row.hourly_cost))issues.push({id:e.row.id,reason:'Invalid hourly rate; known cost withheld'});}else costPence+=cost;
   valid.push({...e.row,workerId:e.worker,costPence:cost});
   const worker=workers.get(e.worker)||{workerId:e.worker,hoursHundredths:0,costPence:0,missingRates:0,records:0};
   worker.hoursHundredths+=e.h;worker.records++;if(cost===null)worker.missingRates++;else worker.costPence+=cost;workers.set(e.worker,worker);
  }
 }
 return {hoursHundredths,costPence,missingRates,issues,dailyViolations,visible,valid,byWorker:[...workers.values()].sort((a,b)=>b.hoursHundredths-a.hoursHundredths||a.workerId.localeCompare(b.workerId))};
}
async function verifyOwner(db,owner){const auth=await db.auth.getUser();if(auth.error||auth.data?.user?.id!==owner)throw Error('Verify your current Crew account.');}
// Only this authenticated trader's own requests and logs are read. This
// is a preflight plausibility check, not a server-side concurrent lock or
// a working-time law assessment for the worker's other engagements.
export async function assertCrewWorkerDay(db,owner,applicationId,workedOn,newHours,excludeId=null){
 await verifyOwner(db,owner);
 const proposed=hoursPence(newHours);
 if(!civilDocumentDate(workedOn)||workedOn>ukDocumentToday()||proposed===null)throw Error('Review the actual work date and hours.');
 const target=await db.from('crew_applications').select('id,status,request_id,worker_id').eq('id',applicationId).maybeSingle();
 if(target.error||!target.data||target.data.id!==applicationId||target.data.status!=='accepted'||!target.data.worker_id)throw Error('Choose an accepted Crew applicant.');
 const request=await db.from('crew_requests').select('id,owner_id').eq('id',target.data.request_id).eq('owner_id',owner).maybeSingle();
 if(request.error||!request.data||request.data.id!==target.data.request_id||request.data.owner_id!==owner)throw Error('Choose an applicant for one of your own Crew requests.');
 const applications=await db.from('crew_applications').select('id,worker_id,request_id,crew_requests!inner(owner_id)',{count:'exact'}).eq('worker_id',target.data.worker_id).eq('crew_requests.owner_id',owner).order('id',{ascending:true}).limit(501);
 const rows=applications.data;
 if(applications.error||!Array.isArray(rows)||!Number.isSafeInteger(applications.count)||applications.count!==rows.length||rows.length>500||!rows.some(r=>r.id===applicationId)||rows.some(r=>r.worker_id!==target.data.worker_id||r.crew_requests?.owner_id!==owner||!r.id))throw Error('Could not verify all of this worker’s assignments in your workspace.');
 const ids=[...new Set(rows.map(r=>r.id))];if(ids.length!==rows.length)throw Error('Duplicate Crew assignments need review.');
 let total=0;const seen=new Set();
 for(let i=0;i<ids.length;i+=50){
  const chunk=ids.slice(i,i+50);
  const logs=await db.from('trade_suite_crew_hours').select('id,hours,worked_on,application_id,tradesperson_id',{count:'exact'}).eq('tradesperson_id',owner).eq('worked_on',workedOn).in('application_id',chunk).order('id',{ascending:true}).limit(101);
  if(logs.error||!Array.isArray(logs.data)||!Number.isSafeInteger(logs.count)||logs.count!==logs.data.length||logs.count>100)throw Error('Could not completely verify the worker’s existing hours.');
  for(const row of logs.data){const h=hoursPence(row.hours);if(!row.id||seen.has(row.id)||h===null||row.tradesperson_id!==owner||row.worked_on!==workedOn||!chunk.includes(row.application_id))throw Error('Review the existing hours for this worker and date.');seen.add(row.id);if(row.id!==excludeId)total+=h;}
 }
 await verifyOwner(db,owner);
 if(total+proposed>2400)throw Error('Recorded hours for this worker cannot exceed 24 hours on one day across your Crew assignments. Review the earlier logs.');
 return {workerId:target.data.worker_id,recordedHundredths:total};
}
