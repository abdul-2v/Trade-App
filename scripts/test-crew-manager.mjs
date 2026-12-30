import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const themeSource=readFileSync(new URL('../theme.ts',import.meta.url),'utf8');
const crewSource=readFileSync(new URL('../TradarrCrewScreen.tsx',import.meta.url),'utf8');
assert.match(themeSource,/customerBackground:\s*'#FFFFFF'/,'Crew and shared tool backgrounds must be pure white');
assert.match(themeSource,/customerTabBar:\s*'#FFFFFF'/,'Customer safe-area surface must be pure white');
assert.match(crewSource,/root:\{flex:1,backgroundColor:C\.customerBackground\}/,'Crew uses the shared white surface');
import {newGroup,publishGroupOffer,newMember,saveTeamMember,newTask,saveTeamTask,ukToday} from '../lib/crewManager.mjs';
const calls=[];
const db={
 rpc:async(name,args)=>{calls.push({name,args});return {data:args.p_group_id,error:null}},
 from:table=>({upsert:value=>({select:()=>({single:async()=>{calls.push({table,value});return {data:value,error:null}}})})})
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
assert.match(ukToday(),/^\d{4}-\d{2}-\d{2}$/);
console.log('Crew group posting, member records, assignment and validation checks passed');
