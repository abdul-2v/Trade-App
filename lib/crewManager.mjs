import {documentPricePence,civilDocumentDate} from './documentMoney.mjs';
import {assertCrewWorkerDay} from './crewHours.mjs';
import {confirmedWrite} from './confirmedWrite.mjs';
import {validateCustomerCollective,containsCollectivePrivateDetails} from './customerCollectiveIntelligence.mjs';
import {reviewCollectiveTerms,collectiveOfferExact,collectiveOpen,verifyCollectiveWrite} from './nativeCollectiveTools.mjs';
// Shared by the native and website workspaces. All records are protected by Supabase RLS.
export const memberRoles=['employee','skilled','helper','apprentice','subcontractor'];
export const memberStatuses=['active','away','archived'];
export const taskStatuses=['planned','in_progress','done','cancelled'];
export const taskKinds=['work','training'];
export const readable=v=>String(v||'').replaceAll('_',' ');
export const ukToday=()=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const get=k=>p.find(x=>x.type===k).value;return get('year')+'-'+get('month')+'-'+get('day')};
const result=r=>{if(r.error)throw Error(r.error.message);return r.data};
const required=(s,min,max,label)=>{const v=String(s??'').trim();if(v.length<min||v.length>max)throw Error(label+' must be '+min+'–'+max+' characters.');return v};
const num=(s,min,max,label)=>{const p=documentPricePence(s,Math.round(max*100));if(p===null||p<Math.round(min*100))throw Error('Enter a valid '+label+' with up to two decimal places.');return p/100};
const date=(s,label)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw Error('Enter '+label+' as YYYY-MM-DD.');return s};
const choice=(v,opts,label)=>{if(!opts.includes(v))throw Error('Select '+label+'.');return v};
export const newMember=id=>({id,name:'',role:'employee',status:'active',notes:''});
export const newTask=(id,memberId='')=>({id,member_id:memberId,title:'',kind:'work',due_on:ukToday(),status:'planned',notes:'',actual_hours:'0',hourly_cost:''});
export const newGroup=(id,offerId,trade='')=>({id,offerId,trade,service:'',area:'',target:'5',price:'',terms:'',vat:false,earliest:''});
export async function loadCrewManager(db,owner){
 const verify=async()=>{const a=await db.auth.getUser();if(a.error||a.data?.user?.id!==owner)throw Error('Your Crew account changed. Refresh your records.');};
 await verify();let limited=false;
 const readAll=async(make)=>{
  const rows=[];
  for(let start=0;start<2000;start+=250){
   const page=result(await make().range(start,start+249))||[];
   rows.push(...page);
   if(page.length<250)return rows;
  }
  limited=true;return rows;
 };
 const [members,tasks,requests,hours]=await Promise.all([
  readAll(()=>db.from('crew_team_members').select('*').eq('owner_id',owner).order('created_at',{ascending:false}).order('id')),
  readAll(()=>db.from('crew_team_tasks').select('*').eq('owner_id',owner).order('due_on',{ascending:true}).order('id')),
  readAll(()=>db.from('crew_requests').select('id,owner_id,title,kind,status,expires_at').eq('owner_id',owner).order('created_at',{ascending:false}).order('id')),
  readAll(()=>db.from('trade_suite_crew_hours').select('*').eq('tradesperson_id',owner).order('worked_on',{ascending:false}).order('id'))
 ]);
 if(members.some(r=>r.owner_id!==owner)||tasks.some(r=>r.owner_id!==owner)||requests.some(r=>r.owner_id!==owner)||hours.some(r=>r.tradesperson_id!==owner))throw Error('Crew records did not match your account.');
 const ids=requests.map(r=>r.id);
 const chunks=values=>Array.from({length:Math.ceil(values.length/60)},(_,i)=>values.slice(i*60,(i+1)*60));
 const applications=[];
 // Sequential batches keep request size and concurrency bounded.
 for(const group of chunks(ids)){
  const rows=await readAll(()=>db.from('crew_applications').select('id,request_id,worker_id,status').in('request_id',group).order('id'));
  if(rows.some(r=>!group.includes(r.request_id)))throw Error('Crew applications did not match your requests.');
  applications.push(...rows);
  if(applications.length>=2000){limited=true;break;}
 }
 const workers=[...new Set(applications.filter(a=>a.status==='accepted').map(a=>a.worker_id))],profiles=[];
 for(const ids of chunks(workers))profiles.push(...(result(await db.from('crew_profiles').select('user_id,display_name').in('user_id',ids))||[]));
 await verify();return {members,tasks,requests,applications,hours,profiles,limited};
}
const memberValue=(owner,d)=>({id:d.id,owner_id:owner,name:required(d.name,1,120,'Name'),role:choice(d.role,memberRoles,'a role'),status:choice(d.status,memberStatuses,'a status'),notes:required(d.notes,0,2000,'Notes')});
const taskValue=(owner,d)=>({id:d.id,owner_id:owner,member_id:required(d.member_id,1,100,'Team member'),title:required(d.title,1,160,'Task title'),kind:choice(d.kind,taskKinds,'a task type'),due_on:date(d.due_on,'a task date'),status:choice(d.status,taskStatuses,'a status'),notes:required(d.notes,0,2000,'Notes'),actual_hours:num(d.actual_hours,0,24,'hours (0–24)'),hourly_cost:String(d.hourly_cost??'').trim()===''?null:num(d.hourly_cost,0,100000,'hourly cost')});
const sameValue=(a,b,key)=>['actual_hours','hourly_cost'].includes(key)&&a!=null&&b!=null?documentPricePence(a,10000000)===documentPricePence(b,10000000):a===b;
const matches=(row,target)=>!!row&&Object.entries(target).every(([key,val])=>sameValue(row[key],val,key));
async function saveOwnedRecord(db,table,owner,target,baseline){
 const read=()=>db.from(table).select('*').eq('id',target.id).eq('owner_id',owner).maybeSingle();
 const prior=result(await read());
 if(matches(prior,target))return prior; // prior confirmed attempt, including lost response
 if(!baseline&&prior)throw Error('This record already exists with different details. Reopen it before editing.');
 if(baseline&&!prior)throw Error('This record is no longer available. Refresh your Crew.');
 if(!baseline)return confirmedWrite({
  write:()=>db.from(table).insert(target).select('*').maybeSingle(),verify:read,matches:row=>matches(row,target)
 });
 const fields=Object.keys(target).filter(k=>!['id','owner_id'].includes(k));
 const changed=fields.filter(key=>!sameValue(target[key],baseline[key],key));
 if(changed.some(key=>!sameValue(prior[key],baseline[key],key)&&!sameValue(prior[key],target[key],key)))throw Error('This record changed on another device. Copy your notes, refresh and reopen it before saving.');
 const patch=Object.fromEntries(changed.map(k=>[k,target[k]]));
 if(!changed.length||matches(prior,patch))return prior;
 const expected={id:target.id,owner_id:owner,...patch};
 const write=()=>{
  let q=db.from(table).update(patch).eq('id',target.id).eq('owner_id',owner);
  // No updated_at in this table: compare all fields as read instead.
  for(const key of changed)q=prior[key]===null?q.is(key,null):q.eq(key,prior[key]);
  return q.select('*').maybeSingle();
 };
 return confirmedWrite({write,verify:read,matches:row=>matches(row,expected)});
}
export async function saveTeamMember(db,owner,d,baseline){
 return saveOwnedRecord(db,'crew_team_members',owner,memberValue(owner,d),baseline?memberValue(owner,baseline):null);
}
export async function saveTeamTask(db,owner,d,baseline){
 const target=taskValue(owner,d);
 const existing=baseline?taskValue(owner,baseline):null;
 if(!existing||existing.member_id!==target.member_id){
  const member=result(await db.from('crew_team_members').select('id,status,owner_id').eq('id',target.member_id).eq('owner_id',owner).maybeSingle());
  if(!member||member.status==='archived')throw Error('Choose an available member from your roster.');
 }
 return saveOwnedRecord(db,'crew_team_tasks',owner,target,existing);
}
export function crewAssignmentSummary(tasks,members,today=ukToday()){
 const roster=new Map(members.map(m=>[m.id,m])),unique=new Map(),conflicts=new Set();
 const reviewIds=new Set();let anonymous=0;
 for(const task of tasks){if(!task?.id){reviewIds.add('anonymous-'+(++anonymous));continue;}const signature=JSON.stringify([task.member_id,task.title,task.kind,task.status,task.due_on,task.actual_hours,task.hourly_cost]);if(unique.has(task.id)){if(unique.get(task.id).signature!==signature)conflicts.add(task.id);}else unique.set(task.id,{task,signature});}
 for(const id of conflicts)reviewIds.add(id);
 const rows=[...unique].filter(([id])=>!conflicts.has(id)).map(([,v])=>v.task);
 const open=rows.filter(t=>['planned','in_progress'].includes(t.status));
 const due=open.filter(t=>civilDocumentDate(t.due_on)&&t.due_on<=today);
 const overdue=due.filter(t=>t.due_on<today);
 let hoursHundredths=0,costPence=0,missingRates=0;
 const memberCounts={};
 for(const row of rows){
  if(!civilDocumentDate(row.due_on)||!roster.has(row.member_id))reviewIds.add(row.id);
  const h=documentPricePence(row.actual_hours,2400),r=documentPricePence(row.hourly_cost,10000000);
  if(h===null){reviewIds.add(row.id);continue;}
  hoursHundredths+=h;
  if(h>0&&r===null){missingRates++;if(row.hourly_cost!=null&&row.hourly_cost!=='')reviewIds.add(row.id);}
  else if(r!==null)costPence+=Math.round(h*r/100);
 }
 for(const row of open)memberCounts[row.member_id]=(memberCounts[row.member_id]||0)+1;
 return {due,overdue,open,memberCounts,hoursHundredths,costPence,missingRates,review:reviewIds.size,needsAvailability:open.filter(t=>roster.get(t.member_id)?.status!=='active')};
}
export async function logCrewHours(db,owner,d){
 const value={id:d.id,tradesperson_id:owner,application_id:required(d.application_id,1,100,'Accepted applicant'),worked_on:date(d.worked_on,'a work date'),hours:num(d.hours,0.01,24,'hours'),hourly_cost:String(d.hourly_cost??'').trim()===''?null:num(d.hourly_cost,0,10000,'hourly cost'),note:required(d.note,0,500,'Note')};
 if(value.worked_on>ukToday())throw Error('Log actual work on today or an earlier date.');
 const read=()=>db.from('trade_suite_crew_hours').select('*').eq('id',value.id).eq('tradesperson_id',owner).maybeSingle();
 const exact=row=>!!row&&['id','tradesperson_id','application_id','worked_on','note'].every(k=>row[k]===value[k])&&documentPricePence(row.hours,2400)===documentPricePence(value.hours,2400)&&(row.hourly_cost===null&&value.hourly_cost===null||row.hourly_cost!=null&&value.hourly_cost!=null&&documentPricePence(row.hourly_cost,1000000)===documentPricePence(value.hourly_cost,1000000));
 const auth=await db.auth.getUser();if(auth.error||auth.data?.user?.id!==owner)throw Error('Verify your current Crew account.');
 const prior=result(await read());
 if(prior){if(!exact(prior))throw Error('This hours record was already saved with different details. Refresh before starting another.');return prior;}
 await assertCrewWorkerDay(db,owner,value.application_id,value.worked_on,value.hours);
 try{return await confirmedWrite({write:()=>db.from('trade_suite_crew_hours').insert(value).select('*').maybeSingle(),verify:read,matches:exact});}
 catch(e){const code=String(e?.code||'');if(code&&code!=='23505'&&!/^5\d{2}$/.test(code)&&!code.startsWith('08'))throw e;throw Object.assign(Error('Hours not confirmed. Retry this exact entry before starting another.'),{retrySame:true});}
}
export function reviewGroupOffer(d,today=ukToday()){
 const group=validateCustomerCollective({...d,window:''},'');
 const terms=reviewCollectiveTerms(d,today);
 if(terms.error)throw Error(terms.error);
 if([group.trade,terms.draft.terms].some(containsCollectivePrivateDetails))throw Error('Keep public offer details to the broad area and service. Remove personal addresses, full postcodes, phone numbers and emails.');
 return {p_group_id:d.id,p_offer_id:d.offerId,p_trade:group.trade,p_service:group.service,p_area:group.area_label,p_target:group.target_homes,p_price:terms.draft.price_per_home,p_terms:terms.draft.terms,p_includes_vat:terms.draft.includes_vat,p_earliest:terms.draft.earliest_date};
}
export async function publishGroupOffer(db,d,expectedOwner,reviewedOn){
 const payload=reviewGroupOffer(d,reviewedOn);
 if(expectedOwner){
  const auth=await db.auth.getUser();
  if(auth.error||auth.data?.user?.id!==expectedOwner)throw Error('Your account changed or could not be verified. Reopen group offers.');
 }
 const exact=async()=>{
  if(!expectedOwner)return false;
  const [g,o]=await Promise.all([
   db.from('trade_collectives').select('id,organiser_id,trade,service,area_label,target_homes').eq('id',payload.p_group_id).eq('organiser_id',expectedOwner).maybeSingle(),
   db.from('trade_collective_offers').select('id,collective_id,tradesperson_id,price_per_home,terms,includes_vat,earliest_date,status').eq('id',payload.p_offer_id).eq('tradesperson_id',expectedOwner).maybeSingle()
  ]);
  return !g.error&&!o.error&&matches(g.data,{id:payload.p_group_id,organiser_id:expectedOwner,trade:payload.p_trade,service:payload.p_service,area_label:payload.p_area,target_homes:payload.p_target})&&collectiveOfferExact(o.data,{id:payload.p_offer_id,collective_id:payload.p_group_id,tradesperson_id:expectedOwner,price_per_home:payload.p_price,terms:payload.p_terms,includes_vat:payload.p_includes_vat,earliest_date:payload.p_earliest,status:'active'});
 };
 let failure;
 try{
  const response=await db.rpc('create_trade_group_offer',payload);
  if(!response.error&&response.data===d.id)return d.id;
  failure=response.error;
 }catch(error){failure=error;}
 try{if(await exact())return d.id;}catch{/* Preserve the reviewed IDs for safe retry. */}
 const code=String(failure?.code||'');
 if(code&&code!=='23505'&&!/^5\d{2}$/.test(code)&&!code.startsWith('08'))throw Error(failure.message||'The group could not be published. Check the details.');
 throw Object.assign(Error('Publication not confirmed. Retry the same offer before editing or creating another.'),{retrySame:true});
}
export async function loadGroups(db,owner){
 const [groups,offers]=await Promise.all([db.from('trade_collectives').select('id,organiser_id,trade,service,area_label,target_homes,member_count,status,closes_at').order('created_at',{ascending:false}).limit(200),db.from('trade_collective_offers').select('*').eq('tradesperson_id',owner).order('created_at',{ascending:false}).limit(200)]);
 return {groups:result(groups)||[],offers:result(offers)||[]};
}
export async function offerExistingGroup(db,owner,group,d,reviewedOn){
 const terms=reviewCollectiveTerms(d,reviewedOn);if(terms.error)throw Error(terms.error);
 if(containsCollectivePrivateDetails(terms.draft.terms))throw Error('Remove private contact and address details from the public offer.');
 const value={id:d.offerId,collective_id:group,tradesperson_id:owner,...terms.draft,status:'active'};
 const read=()=>db.from('trade_collective_offers').select('*').eq('id',value.id).eq('tradesperson_id',owner).maybeSingle();
 const prior=result(await read());
 if(collectiveOfferExact(prior,value))return prior;
 if(prior)throw Error('This offer already exists with different details. Reopen it before editing.');
 const target=result(await db.from('trade_collectives').select('id,status,closes_at').eq('id',group).maybeSingle());
 if(!collectiveOpen(target))throw Error('This group is no longer open.');
 const saved=await verifyCollectiveWrite(()=>db.from('trade_collective_offers').insert(value).select('*').maybeSingle(),read,value);
 if(!saved)throw Object.assign(Error('Publication not confirmed. Retry this same offer.'),{retrySame:true});
 return saved;
}
export async function withdrawGroupOffer(db,owner,id){
 return result(await db.from('trade_collective_offers').update({status:'withdrawn'}).eq('id',id).eq('tradesperson_id',owner).select().single());
}

export {crewHoursSummary,crewPeriodStart} from './crewHours.mjs';
