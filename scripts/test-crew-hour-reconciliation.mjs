import assert from 'node:assert/strict';
import {crewHoursSummary,assertCrewWorkerDay,crewPeriodStart} from '../lib/crewHours.mjs';
const today='2027-01-01',apps=[{id:'a',worker_id:'one'},{id:'b',worker_id:'one'},{id:'c',worker_id:'two'}];
const row=(id,app,hours,rate,date=today)=>({id,application_id:app,tradesperson_id:'owner',worked_on:date,hours,hourly_cost:rate,note:''});
const base=[row('1','a','2.5','19.95'),row('2','b','3',null),row('3','c','4',0)];
let s=crewHoursSummary([...base,base[0]],apps,today);
assert.equal(s.hoursHundredths,950);assert.equal(s.costPence,4988);assert.equal(s.missingRates,1);assert.equal(s.byWorker[0].workerId,'one');
s=crewHoursSummary([...base,row('4','b',22,10)],apps,today);assert.equal(s.hoursHundredths,400);assert.equal(s.dailyViolations[0].workerId,'one');assert.equal(s.issues.length,3);
s=crewHoursSummary([...base,row('1','a','4','19.95'),row('bad','c',2,'1e3'),row('unknown','x',3,10),row('future','c',1,10,'2027-01-02')],apps,today);assert.equal(s.hoursHundredths,900);assert.equal(s.missingRates,2);assert.equal(s.issues.length,4);
assert.equal(crewPeriodStart(today,'week'),'2026-12-26');assert.equal(crewPeriodStart(today,'month'),'2026-12-03');assert.equal(crewPeriodStart(today,'all'),'');
for(let i=1;i<=500;i++){
 let total=0,cost=0,missing=0;const logs=[];
 for(let j=0;j<5;j++){const h=1+(i*37+j*133)%400,r=(i*89+j*23)%10000;const known=(i+j)%4!==0;logs.push(row('x'+j,j%2?'a':'b',h/100,known?r/100:null));total+=h;if(known)cost+=Number((BigInt(h)*BigInt(r)+50n)/100n);else missing++;}
 const actual=crewHoursSummary(logs,apps,today);assert.equal(actual.hoursHundredths,total);assert.equal(actual.costPence,cost);assert.equal(actual.missingRates,missing);
}
function fake({appCount=2,logCount=2,ownerMismatch=false,accountChange=false}={}){
 const requests=[{id:'a',worker_id:'one',request_id:'r1',crew_requests:{owner_id:'owner'}},{id:'b',worker_id:'one',request_id:'r2',crew_requests:{owner_id:ownerMismatch?'foreign':'owner'}}];const logs=[row('old-a','a',12,10),row('old-b','b',10,10)];
 let auth=0;return {auth:{getUser:async()=>({data:{user:{id:accountChange&&++auth>1?'foreign':'owner'}}})},from(table){const filters={};let inner=false;
  const q={select(fields){inner=fields.includes('!inner');return q},eq(k,v){filters[k]=v;return q},in(k,v){filters[k]=v;return q},order(){return q},maybeSingle(){return Promise.resolve({data:table==='crew_applications'?{id:'a',status:'accepted',request_id:'r1',worker_id:'one'}:{id:'r1',owner_id:'owner'}})},limit(n){if(inner){assert.deepEqual(filters,{worker_id:'one','crew_requests.owner_id':'owner'});assert.equal(n,501);return Promise.resolve({data:requests,count:appCount});}assert.deepEqual(filters,{tradesperson_id:'owner',worked_on:today,application_id:['a','b']});assert.equal(n,101);return Promise.resolve({data:logs,count:logCount});}};return q;}};
}
assert.equal((await assertCrewWorkerDay(fake(),'owner','a',today,'2')).recordedHundredths,2200);
assert.equal((await assertCrewWorkerDay(fake(),'owner','a',today,'12','old-a')).recordedHundredths,1000);
await assert.rejects(()=>assertCrewWorkerDay(fake(),'owner','a',today,'2.01'),/cannot exceed 24/);
for(const options of [{appCount:3},{logCount:101},{ownerMismatch:true},{accountChange:true}])await assert.rejects(()=>assertCrewWorkerDay(fake(options),'owner','a',today,'1'));
console.log('500 independent Crew hour/cost totals, exact identity, worker-day limits across assignments, missing-rate and scoped preflight/retry checks passed.');
