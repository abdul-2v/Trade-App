// Shared by the native and website workspaces. All records are protected by Supabase RLS.
export const memberRoles=['employee','skilled','helper','apprentice','subcontractor'];
export const memberStatuses=['active','away','archived'];
export const taskStatuses=['planned','in_progress','done','cancelled'];
export const taskKinds=['work','training'];
export const readable=v=>String(v||'').replaceAll('_',' ');
export const ukToday=()=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const get=k=>p.find(x=>x.type===k).value;return get('year')+'-'+get('month')+'-'+get('day')};
const result=r=>{if(r.error)throw Error(r.error.message);return r.data};
const required=(s,min,max,label)=>{const v=String(s??'').trim();if(v.length<min||v.length>max)throw Error(label+' must be '+min+'–'+max+' characters.');return v};
const num=(s,min,max,label)=>{const v=Number(s);if(String(s??'').trim()===''||!Number.isFinite(v)||v<min||v>max)throw Error('Enter a valid '+label+'.');return Math.round(v*100)/100};
const date=(s,label)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw Error('Enter '+label+' as YYYY-MM-DD.');return s};
const choice=(v,opts,label)=>{if(!opts.includes(v))throw Error('Select '+label+'.');return v};
export const newMember=id=>({id,name:'',role:'employee',status:'active',notes:''});
export const newTask=(id,memberId='')=>({id,member_id:memberId,title:'',kind:'work',due_on:ukToday(),status:'planned',notes:'',actual_hours:'0',hourly_cost:''});
export const newGroup=(id,offerId,trade='')=>({id,offerId,trade,service:'',area:'',target:'5',price:'',terms:'',vat:false,earliest:''});
export async function loadCrewManager(db,owner){
 const [members,tasks,requests,hours]=await Promise.all([
  db.from('crew_team_members').select('*').eq('owner_id',owner).order('created_at',{ascending:false}),
  db.from('crew_team_tasks').select('*').eq('owner_id',owner).order('due_on',{ascending:true}).order('created_at',{ascending:false}),
  db.from('crew_requests').select('id,title,kind,status,expires_at').eq('owner_id',owner).order('created_at',{ascending:false}),
  db.from('trade_suite_crew_hours').select('*').eq('tradesperson_id',owner).order('worked_on',{ascending:false})
 ]);
 const req=result(requests)||[];const ids=req.map(r=>r.id);
 const applications=ids.length?result(await db.from('crew_applications').select('id,request_id,worker_id,status').in('request_id',ids))||[]:[];
 const workers=[...new Set(applications.filter(a=>a.status==='accepted').map(a=>a.worker_id))];
 const profiles=workers.length?result(await db.from('crew_profiles').select('user_id,display_name').in('user_id',workers))||[]:[];
 return {members:result(members)||[],tasks:result(tasks)||[],requests:req,applications,hours:result(hours)||[],profiles};
}
export async function saveTeamMember(db,owner,d){
 const value={id:d.id,owner_id:owner,name:required(d.name,1,120,'Name'),role:choice(d.role,memberRoles,'a role'),status:choice(d.status,memberStatuses,'a status'),notes:required(d.notes,0,2000,'Notes')};
 return result(await db.from('crew_team_members').upsert(value,{onConflict:'id'}).select().single());
}
export async function saveTeamTask(db,owner,d){
 const value={id:d.id,owner_id:owner,member_id:required(d.member_id,1,100,'Team member'),title:required(d.title,1,160,'Task title'),kind:choice(d.kind,taskKinds,'a task type'),due_on:date(d.due_on,'a task date'),status:choice(d.status,taskStatuses,'a status'),notes:required(d.notes,0,2000,'Notes'),actual_hours:num(d.actual_hours,0,24,'hours (0–24)'),hourly_cost:String(d.hourly_cost??'').trim()===''?null:num(d.hourly_cost,0,100000,'hourly cost')};
 return result(await db.from('crew_team_tasks').upsert(value,{onConflict:'id'}).select().single());
}
export async function logCrewHours(db,owner,d){
 const value={id:d.id,tradesperson_id:owner,application_id:required(d.application_id,1,100,'Accepted applicant'),worked_on:date(d.worked_on,'a work date'),hours:num(d.hours,0.01,24,'hours'),hourly_cost:String(d.hourly_cost??'').trim()===''?null:num(d.hourly_cost,0,100000,'hourly cost'),note:required(d.note,0,1000,'Note')};
 // Stable client ID makes a retry of the same hours record safe.
 const prior=result(await db.from('trade_suite_crew_hours').select('*').eq('id',d.id).eq('tradesperson_id',owner).maybeSingle());
 if(prior){if(prior.application_id!==value.application_id||prior.worked_on!==value.worked_on||Number(prior.hours)!==value.hours||String(prior.hourly_cost??'')!==String(value.hourly_cost??'')||prior.note!==value.note)throw Error('This hours record was already saved. Refresh before starting another.');return prior}
 return result(await db.from('trade_suite_crew_hours').insert(value).select().single());
}
export async function publishGroupOffer(db,d){
 const target=num(d.target,2,25,'number of homes');if(!Number.isInteger(target))throw Error('Enter a whole number of homes.');
 const earliest=d.earliest?date(d.earliest,'an earliest date'):null;
 if(earliest&&earliest<ukToday())throw Error('Choose today or a future date.');
 return result(await db.rpc('create_trade_group_offer',{p_group_id:d.id,p_offer_id:d.offerId,p_trade:required(d.trade,2,60,'Trade'),p_service:required(d.service,8,180,'Service'),p_area:required(d.area,2,50,'Area'),p_target:target,p_price:num(d.price,0.01,999999.99,'price per home'),p_terms:required(d.terms,15,750,'Offer terms'),p_includes_vat:!!d.vat,p_earliest:earliest}));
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
