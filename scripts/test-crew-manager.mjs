import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const themeSource=readFileSync(new URL('../theme.ts',import.meta.url),'utf8');
const crewSource=readFileSync(new URL('../TradarrCrewScreen.tsx',import.meta.url),'utf8');
assert.match(themeSource,/customerBackground:\s*'#FFFFFF'/,'Crew and shared tool backgrounds must be pure white');
assert.match(themeSource,/customerTabBar:\s*'#FFFFFF'/,'Customer safe-area surface must be pure white');
assert.match(crewSource,/root:\{flex:1,backgroundColor:C\.customerBackground\}/,'Crew uses the shared white surface');
import {newGroup,publishGroupOffer,newMember,saveTeamMember,newTask,saveTeamTask,ukToday,crewAssignmentSummary,reviewGroupOffer,logCrewHours,offerExistingGroup} from '../lib/crewManager.mjs';
const calls=[];
const tables={crew_team_members:[],crew_team_tasks:[],trade_collectives:[],trade_collective_offers:[],crew_applications:[],crew_requests:[],trade_suite_crew_hours:[]};
let loseAck=false,race=false;
const db={
 auth:{getUser:async()=>({data:{user:{id:'owner-id'}},error:null})},
 rpc:async(name,args)=>{calls.push({name,args});if(loseAck){loseAck=false;tables.trade_collectives.push({id:args.p_group_id,organiser_id:'owner-id',trade:args.p_trade,service:args.p_service,area_label:args.p_area,target_homes:args.p_target});tables.trade_collective_offers.push({id:args.p_offer_id,collective_id:args.p_group_id,tradesperson_id:'owner-id',price_per_home:args.p_price,terms:args.p_terms,includes_vat:args.p_includes_vat,earliest_date:args.p_earliest,status:'active'});throw Error('lost acknowledgement');}return {data:args.p_group_id,error:null}},
 from:table=>{
  let payload=null,action='read';const filters={};let projection='';
  const selectedRows=()=>tables[table].map(r=>table==='crew_applications'&&projection.includes('crew_requests!inner')?{...r,crew_requests:tables.crew_requests.find(x=>x.id===r.request_id)}:r).filter(r=>Object.entries(filters).every(([k,v])=>{const a=k==='crew_requests.owner_id'?r.crew_requests?.owner_id:r[k];return Array.isArray(v)?v.includes(a):a===v;}));
  const q={select(fields){projection=fields||'';return q},order(){return q},in(k,v){filters[k]=v;return q},eq(k,v){filters[k]=v;return q},is(k,v){filters[k]=v;return q},insert(v){action='insert';payload=v;return q},update(v){action='update';payload=v;return q}, limit(n){const rows=selectedRows();return Promise.resolve({data:rows.slice(0,n),count:rows.length,error:null})},
  async maybeSingle(){
   const values=tables[table];
   if(action==='read')return {data:values.find(r=>Object.entries(filters).every(([k,v])=>r[k]===v))??null,error:null};
   if(race&&action==='update'){race=false;const record=values.find(r=>r.id===filters.id);record.name='Other-device race';}
   if(action==='insert'){if(values.some(r=>r.id===payload.id))return {data:null,error:{code:'23505'}};values.push({...payload});calls.push({table,value:payload});}
   if(action==='update'){const r=values.find(r=>Object.entries(filters).every(([k,v])=>r[k]===v));if(!r)return {data:null,error:null};Object.assign(r,payload);calls.push({table,value:payload});}
   if(loseAck){loseAck=false;throw Error('lost acknowledgement');}
   return {data:values.find(r=>r.id===(payload.id??filters.id))??null,error:null};
  }};return q;
 }
};
const draft={...newGroup('group-id','offer-id','Plumbing'),service:'Annual boiler servicing',area:'Leicester',target:'5',price:'80.50',terms:'Includes labour and standard service checks',vat:true};
assert.equal(await publishGroupOffer(db,draft),'group-id');
assert.equal(calls[0].args.p_price,80.5);
assert.equal(calls[0].name,'create_trade_group_offer');
await assert.rejects(()=>publishGroupOffer(db,{...draft,target:'1'}));
await assert.rejects(()=>publishGroupOffer(db,{...draft,terms:'Short'}));
await assert.rejects(()=>publishGroupOffer(db,{...draft,price:'-1'}));
const member={...newMember('member-id'),name:'Example worker',role:'apprentice'};
await saveTeamMember(db,'owner-id',member);
assert.equal(calls[1].value.owner_id,'owner-id');
const task={...newTask('task-id','member-id'),title:'Training review',kind:'training',actual_hours:'2',hourly_cost:'15'};
await saveTeamTask(db,'owner-id',task);
assert.equal(calls[2].value.member_id,'member-id');
assert.equal(calls[2].value.actual_hours,2);
await assert.rejects(()=>saveTeamTask(db,'owner-id',{...task,actual_hours:'25'}));
await assert.rejects(()=>saveTeamTask(db,'owner-id',{...task,due_on:'2026-02-30'}));
assert.throws(()=>reviewGroupOffer({...draft,target:'4.001'}));
assert.throws(()=>reviewGroupOffer({...draft,price:'1e2'}));
assert.throws(()=>reviewGroupOffer({...draft,price:'80.005'}));
loseAck=true;
const updated=await saveTeamMember(db,'owner-id',{...member,name:'Modified name'},member);
assert.equal(updated.name,'Modified name');
const baseline={...member,name:'Modified name'};
tables.crew_team_members[0].notes='Website notes';
const patched=await saveTeamMember(db,'owner-id',{...baseline,name:'Second name'},baseline);
assert.equal(patched.notes,'Website notes');
await assert.rejects(()=>saveTeamMember(db,'owner-id',{...baseline,name:'Conflict'},baseline),/another device/);
const newBaseline={...baseline,name:'Second name',notes:'Website notes'};
race=true;
await assert.rejects(()=>saveTeamMember(db,'owner-id',{...newBaseline,name:'Attempted edit'},newBaseline));
assert.equal(tables.crew_team_members[0].name,'Other-device race');
await assert.rejects(()=>saveTeamTask(db,'owner-id',{...task,id:'other-task',member_id:'missing'}),/available member/);
const summary=crewAssignmentSummary([
 {id:'1',member_id:'m',status:'planned',due_on:'2026-12-30',actual_hours:'1.50',hourly_cost:'19.95'},
 {id:'2',member_id:'m',status:'done',due_on:'2027-01-01',actual_hours:'2.00',hourly_cost:null},
 {id:'3',member_id:'m',status:'cancelled',due_on:'2027-01-01',actual_hours:'0.50',hourly_cost:'20.00'}
],[{id:'m',status:'away'}],'2027-01-01');
assert.equal(summary.costPence,3993);
assert.equal(summary.hoursHundredths,400);
assert.equal(summary.missingRates,1);
assert.equal(summary.overdue.length,1);
assert.equal(summary.needsAvailability.length,1);
assert.match(ukToday(),/^\d{4}-\d{2}-\d{2}$/);
console.log('Crew group posting, member records, assignment and validation checks passed');

assert.throws(()=>reviewGroupOffer({...draft,area:'LE1 5AB'}),/broad area/);
assert.throws(()=>reviewGroupOffer({...draft,terms:'Contact this person on 07700 900123 for details'}),/public offer/);
assert.throws(()=>reviewGroupOffer({...draft,earliest:'2026-02-30'}),/real earliest date/);
assert.throws(()=>reviewGroupOffer({...draft,target:'2.0'}),/whole households/);
const priorCalls=calls.length;
await assert.rejects(()=>publishGroupOffer(db,draft,'wrong-owner'),/account changed/);
assert.equal(calls.length,priorCalls);
loseAck=true;
assert.equal(await publishGroupOffer(db,{...draft,id:'lost-group',offerId:'lost-offer'},'owner-id'),'lost-group');
assert.equal(tables.trade_collective_offers.at(-1).id,'lost-offer');
tables.trade_collectives.push({id:'open-group',status:'open',closes_at:new Date(Date.now()+86400000).toISOString()});
loseAck=true;
const offer=await offerExistingGroup(db,'owner-id','open-group',{...draft,offerId:'existing-offer'});
assert.equal(offer.id,'existing-offer');
tables.trade_collectives.at(-1).status='closed';
assert.equal((await offerExistingGroup(db,'owner-id','open-group',{...draft,offerId:'existing-offer'})).id,'existing-offer');
await assert.rejects(()=>offerExistingGroup(db,'owner-id','open-group',{...draft,offerId:'fresh-offer'}),/no longer open/);
tables.crew_applications.push({id:'accepted-a',status:'accepted',request_id:'owned-request',worker_id:'one-worker'},{id:'accepted-b',status:'accepted',request_id:'owned-request-2',worker_id:'one-worker'},{id:'foreign-a',status:'accepted',request_id:'other-request',worker_id:'one-worker'});
tables.crew_requests.push({id:'owned-request',owner_id:'owner-id'},{id:'owned-request-2',owner_id:'owner-id'},{id:'other-request',owner_id:'another'});
const hours={id:'hours-a',application_id:'accepted-a',worked_on:ukToday(),hours:'3.50',hourly_cost:'19.95',note:'Recorded actual work'};
loseAck=true;
assert.equal((await logCrewHours(db,'owner-id',hours)).id,'hours-a');
assert.equal((await logCrewHours(db,'owner-id',hours)).id,'hours-a');
assert.equal(tables.trade_suite_crew_hours.length,1);
await assert.rejects(()=>logCrewHours(db,'owner-id',{...hours,hours:'4'}),/different details/);
await assert.rejects(()=>logCrewHours(db,'owner-id',{...hours,id:'hours-b',hours:'21'}),/cannot exceed 24/);
await assert.rejects(()=>logCrewHours(db,'owner-id',{...hours,id:'cross-assignment',application_id:'accepted-b',hours:'21'}),/cannot exceed 24/);
assert.equal((await logCrewHours(db,'owner-id',{...hours,id:'valid-cross-assignment',application_id:'accepted-b',hours:'1'})).id,'valid-cross-assignment');
await assert.rejects(()=>logCrewHours(db,'owner-id',{...hours,id:'hours-b',application_id:'foreign-a'}),/own Crew/);
await assert.rejects(()=>logCrewHours(db,'owner-id',{...hours,id:'hours-b',worked_on:'2099-01-01'}),/earlier date/);
await assert.rejects(()=>logCrewHours(db,'owner-id',{...hours,id:'hours-b',hourly_cost:'10000.01'}),/hourly cost/);
await assert.rejects(()=>logCrewHours(db,'owner-id',{...hours,id:'hours-b',note:'a'.repeat(501)}),/Note/);
console.log('Group privacy, actual offer dates, exact atomic receipt after lost acknowledgement, closed-group retry, accepted/owner scoped Crew hours and actual date/daily limits verified.');
await import('./test-crew-hour-reconciliation.mjs');
