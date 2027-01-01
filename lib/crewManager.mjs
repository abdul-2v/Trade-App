import {documentPricePence} from './documentMoney.mjs';
import {confirmedWrite} from './confirmedWrite.mjs';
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
 let limited=false;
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
  readAll(()=>db.from('crew_requests').select('id,title,kind,status,expires_at').eq('owner_id',owner).order('created_at',{ascending:false}).order('id')),
  readAll(()=>db.from('trade_suite_crew_hours').select('*').eq('tradesperson_id',owner).order('worked_on',{ascending:false}).order('id'))
 ]);
 const ids=requests.map(r=>r.id);
 const chunks=values=>Array.from({length:Math.ceil(values.length/60)},(_,i)=>values.slice(i*60,(i+1)*60));
 const applications=[];
 // Sequential batches keep request size and concurrency bounded.
 for(const group of chunks(ids)){
  const rows=await readAll(()=>db.from('crew_applications').select('id,request_id,worker_id,status').in('request_id',group).order('id'));
  applications.push(...rows);
  if(applications.length>=2000){limited=true;break;}
 }
 const workers=[...new Set(applications.filter(a=>a.status==='accepted').map(a=>a.worker_id))],profiles=[];
 for(const ids of chunks(workers))profiles.push(...(result(await db.from('crew_profiles').select('user_id,display_name').in('user_id',ids))||[]));
 return {members,tasks,requests,applications,hours,profiles,limited};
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
 const roster=new Map(members.map(m=>[m.id,m]));
 const valid=tasks.filter(t=>t.status!=='cancelled');
 const open=valid.filter(t=>['planned','in_progress'].includes(t.status));
 const due=open.filter(t=>t.due_on<=today);
 const overdue=due.filter(t=>t.due_on<today);
 let hoursHundredths=0,costPence=0,missingRates=0,review=0;
 const memberCounts={};
 for(const row of tasks){
  const h=documentPricePence(row.actual_hours,2400),r=documentPricePence(row.hourly_cost,10000000);
  if(h===null){review++;continue;}
  hoursHundredths+=h;
  if(h>0&&r===null){missingRates++;if(row.hourly_cost!=null&&row.hourly_cost!=='')review++;}
  else if(r!==null)costPence+=Math.round(h*r/100);
 }
 for(const row of open)memberCounts[row.member_id]=(memberCounts[row.member_id]||0)+1;
 return {due,overdue,open,memberCounts,hoursHundredths,costPence,missingRates,review,needsAvailability:open.filter(t=>roster.get(t.member_id)?.status!=='active')};
}
export async function logCrewHours(db,owner,d){
 const value={id:d.id,tradesperson_id:owner,application_id:required(d.application_id,1,100,'Accepted applicant'),worked_on:date(d.worked_on,'a work date'),hours:num(d.hours,0.01,24,'hours'),hourly_cost:String(d.hourly_cost??'').trim()===''?null:num(d.hourly_cost,0,100000,'hourly cost'),note:required(d.note,0,1000,'Note')};
 // Stable client ID makes a retry of the same hours record safe.
 const prior=result(await db.from('trade_suite_crew_hours').select('*').eq('id',d.id).eq('tradesperson_id',owner).maybeSingle());
 if(prior){if(prior.application_id!==value.application_id||prior.worked_on!==value.worked_on||Number(prior.hours)!==value.hours||String(prior.hourly_cost??'')!==String(value.hourly_cost??'')||prior.note!==value.note)throw Error('This hours record was already saved. Refresh before starting another.');return prior}
 return result(await db.from('trade_suite_crew_hours').insert(value).select().single());
}
export function reviewGroupOffer(d){
 const target=num(d.target,2,25,'number of homes');if(!Number.isInteger(target))throw Error('Enter a whole number of homes.');
 const earliest=d.earliest?date(d.earliest,'an earliest date'):null;
 if(earliest&&earliest<ukToday())throw Error('Choose today or a future date.');
 return {p_group_id:d.id,p_offer_id:d.offerId,p_trade:required(d.trade,2,60,'Trade'),p_service:required(d.service,8,180,'Service'),p_area:required(d.area,2,50,'Area'),p_target:target,p_price:num(d.price,0.01,999999.99,'price per home'),p_terms:required(d.terms,15,750,'Offer terms'),p_includes_vat:!!d.vat,p_earliest:earliest};
}
export async function publishGroupOffer(db,d){
 const payload=reviewGroupOffer(d);
 const id=result(await db.rpc('create_trade_group_offer',payload));
 if(id!==d.id)throw Error('Publication not confirmed. Retry the same offer.');
 return id;
}
export async function loadGroups(db,owner){
 const [groups,offers]=await Promise.all([db.from('trade_collectives').select('id,organiser_id,trade,service,area_label,target_homes,member_count,status,closes_at').order('created_at',{ascending:false}).limit(200),db.from('trade_collective_offers').select('*').eq('tradesperson_id',owner).order('created_at',{ascending:false}).limit(200)]);
 return {groups:result(groups)||[],offers:result(offers)||[]};
}
export async function offerExistingGroup(db,owner,group,d){
 return result(await db.from('trade_collective_offers').insert({id:d.offerId,collective_id:group,tradesperson_id:owner,price_per_home:num(d.price,0.01,999999.99,'price per home'),terms:required(d.terms,15,750,'Offer terms'),includes_vat:!!d.vat,earliest_date:d.earliest?date(d.earliest,'an earliest date'):null,status:'active'}).select().single());
}
export async function withdrawGroupOffer(db,owner,id){
 return result(await db.from('trade_collective_offers').update({status:'withdrawn'}).eq('id',id).eq('tradesperson_id',owner).select().single());
}
