import assert from 'node:assert/strict';
import {ukDayWindow,smartDay,calendarICS} from '../lib/nextWorkflows.mjs';
import {loadSmartDay} from '../lib/smartDayRepo.mjs';
const spring=new Date('2027-03-28T12:00:00Z'),autumn=new Date('2027-10-31T12:00:00Z');
assert.deepEqual(ukDayWindow(spring),{today:'2027-03-28',start:'2027-03-28T00:00:00.000Z',end:'2027-03-28T23:00:00.000Z',minutes:1380});
assert.deepEqual(ukDayWindow(autumn),{today:'2027-10-31',start:'2027-10-30T23:00:00.000Z',end:'2027-11-01T00:00:00.000Z',minutes:1500});
const now=new Date('2027-01-01T12:00:00Z'),start=Date.parse('2027-01-01T00:00:00Z');
const visit=(id,a,b)=>({id,tradesperson_id:'owner',status:'scheduled',title:id,starts_at:new Date(start+a*60000).toISOString(),ends_at:new Date(start+b*60000).toISOString()});
const fixtures=[visit('overnight',-60,30),visit('back-to-back',30,60),visit('later',80,120),visit('tomorrow',1420,1480),visit('excluded-before',-30,0),visit('excluded-after',1440,1460)];
const day=smartDay({appointments:fixtures,travelAllowance:30},now);
assert.equal(day.visits.length,4);assert.equal(day.bookedMinutes,120);assert(day.visits[0].continuesFromPreviousDay);assert(day.visits.at(-1).continuesIntoNextDay);
assert.equal(day.tightTransitions[0].shortfallMinutes,30);assert.equal(day.tightTransitions[1].shortfallMinutes,10);
assert.match(calendarICS(day.visits),/DTSTART:20261231T230000Z/);
assert.equal(smartDay({appointments:[...fixtures,{...fixtures[0],title:'Conflict'}]},now).bookedMinutes,null);
assert.equal(smartDay({appointments:[...fixtures,fixtures[0]]},now).bookedMinutes,120);
assert.equal(smartDay({appointments:[...fixtures,{...fixtures[0],starts_at:'bad'}]},now).scheduleComplete,false);
for(let z=1;z<=400;z++){
 const occupied=new Uint8Array(1440);const visits=[];
 for(let i=0;i<10;i++){const a=(z*173+i*311)%1700-130,b=a+1+(z*59+i*613)%240;visits.push(visit('v'+i,a,b));for(let m=Math.max(a,0);m<Math.min(b,1440);m++)occupied[m]=1;}
 const plan=smartDay({appointments:visits,travelAllowance:30},now);
 assert.equal(plan.bookedMinutes,occupied.reduce((a,b)=>a+b,0));
 for(const gap of plan.gaps){const a=(Date.parse(gap.start)-start)/60000,b=(Date.parse(gap.end)-start)/60000;assert.equal(occupied.slice(a,b).reduce((x,y)=>x+y,0),0);assert.equal(gap.availableMinutes,Math.max(0,b-a-30));}
}
const assigned=fixtures.slice(0,4);
function fake({records=assigned,count=records.length,switchAccount=false,error=false}={}){
 let auth=0;
 return {auth:{getUser:async()=>({data:{user:{id:switchAccount&&++auth>1?'other':'owner'}}})},from(table){assert.equal(table,'trade_appointments');const f=[];const q={select(_fields,o){assert.equal(o.count,'exact');return q},eq(k,v){f.push(['eq',k,v]);return q},lt(k,v){f.push(['lt',k,v]);return q},gt(k,v){f.push(['gt',k,v]);return q},order(){return q},limit(n){assert.equal(n,501);assert.deepEqual(f,[['eq','tradesperson_id','owner'],['eq','status','scheduled'],['lt','starts_at','2027-01-02T00:00:00.000Z'],['gt','ends_at','2027-01-01T00:00:00.000Z']]);return Promise.resolve({data:records,count,error:error?{message:'offline'}:null})}};return q;}};
}
assert.equal((await loadSmartDay(fake(),now)).records.length,4);
for(const opts of [{count:501},{switchAccount:true},{error:true},{records:[visit('not overlapping',1440,1460)]},{records:[{...assigned[0],tradesperson_id:'other'}]}])await assert.rejects(()=>loadSmartDay(fake(opts),now));
console.log('Smart Day: 400 independent minute occupancy checks, exact DST civil bounds, overnight clipping, explicit travel allowance, owner/cap guards and calendar preservation passed.');
