import assert from 'node:assert/strict';
import {validateAutomotiveRecordPurpose,vehicleInspectionSummary,runningExpenseSummary,maintenanceTimeline} from '../lib/automotiveRecords.mjs';
import {mechanicTools,customerTools,validateVehicle,calendarReminder} from '../lib/automotive.mjs';
const today='2027-01-01';
const mechanic=id=>mechanicTools.find(x=>x.id===id),customer=id=>customerTools.find(x=>x.id===id);
assert.throws(()=>validateAutomotiveRecordPurpose(mechanic('health'),{check0:'Not checked'},today),/actual observation/);
const check=vehicleInspectionSummary(mechanic('health'),{check0:'Good',check1:'Urgent attention',check2:'Not checked'});
assert.deepEqual([check.total,check.observed,check.untouched,check.attention,check.urgent],[9,2,7,1,1]);
assert.deepEqual(check.findings,[{label:'Brakes',status:'Urgent attention'}]);
assert.throws(()=>validateAutomotiveRecordPurpose(mechanic('damage'),{damageType:'Scratch',details:'small'},today),/Select the panel/);
assert.doesNotThrow(()=>validateAutomotiveRecordPurpose(mechanic('damage'),{areas:['Bonnet'],damageType:'Scratch',details:'small mark observed'},today));
assert.throws(()=>validateAutomotiveRecordPurpose(mechanic('service-history'),{date:'2027-01-02',miles:'1000',work:'Service'},today));
assert.throws(()=>validateAutomotiveRecordPurpose(mechanic('service-history'),{date:'2027-01-01',miles:'1000',work:'Service',due:'2026-12-31'},today));
assert.throws(()=>validateAutomotiveRecordPurpose(customer('maintenance'),{item:'Oil',mileage:'10.5',reference:'Manual'},today));
assert.doesNotThrow(()=>validateAutomotiveRecordPurpose(customer('maintenance'),{item:'Oil',mileage:'10000',reference:'Manual'},today));
assert.throws(()=>validateVehicle({make:' Ford ',model:'Focus',mileage:'1.5'}));
assert.equal(validateVehicle({make:'Ford',model:'Focus',registration:'ab01 cde'}).registration,'AB01 CDE');
const records=[
 {kind:'running',data:{date:'2027-01-01',category:'Fuel',cost:'19.95'}},
 {kind:'running',data:{date:'2027-01-01',category:'Fuel',cost:'0.05'}},
 {kind:'running',data:{date:'2026-12-31',category:'Tax',cost:'20.00'}},
 {kind:'running',data:{date:'',category:'Repair',cost:'2.50'}},
 {kind:'running',data:{date:'2027-01-02',category:'Repair',cost:'500'}},
 {kind:'running',data:{date:'2027-01-01',category:'Other',cost:'not money'}},
 {kind:'fuel',data:{cost:'1000'}},
];
const month=runningExpenseSummary(records,{period:'month',today});
assert.equal(month.pence,2000);assert.equal(month.included,2);assert.equal(month.review,2);
assert.deepEqual(month.categories,[{label:'Fuel',pence:2000}]);
assert.equal(runningExpenseSummary(records,{period:'all',today}).pence,4250);
const timing=maintenanceTimeline({mileage:'9900',mot_due:'2027-01-01',service_due:'2027-01-05'},[
 {kind:'service-history',data:{date:'2025-01-01',due:'2026-01-01'}},
 {kind:'service-history',data:{date:'2026-12-01',due:'2027-01-05'}},
 {kind:'service-history',data:{date:'2027-01-10',due:'2027-01-11'}},
 {kind:'maintenance',data:{item:'Oil change',mileage:'10000',reference:'Manual'}},
 {kind:'maintenance',data:{item:'Filter',mileage:'9000',reference:'Manual'}},
 {kind:'reminders',data:{name:'MOT review',due:'2027-01-03',reference:'Certificate'}},
],today);
assert.equal(timing[0].title,'Filter');assert.equal(timing[0].remainingMiles,-900);
assert.equal(timing.find(x=>x.title==='Oil change').status,'Coming up');
assert.equal(timing.find(x=>x.title==='Oil change').due,'');
assert.equal(timing.find(x=>x.title==='MOT').status,'Due today / mileage reached');
assert(!timing.some(x=>x.due==='2026-01-01'||x.due==='2027-01-11'));
const ics=calendarReminder('MOT','2028-02-29','vehicle-a');
assert.match(ics,/DTEND;VALUE=DATE:20280301/);
assert.notEqual(ics.match(/UID:.*/)[0],calendarReminder('MOT','2028-02-29','vehicle-b').match(/UID:.*/)[0]);
console.log('Vehicle record intelligence: real observations not automatic passes, date/mileage and purpose-specific validation, exact recorded expense periods, latest service due and mileage-based schedule, distinct calendar reminder IDs passed.');
const {fuelHistorySummary}=await import('../lib/automotiveRecords.mjs');
const trip=(id,distance,litres,cost)=>({id,kind:'fuel',data:{distance,litres,cost}});
const f1=trip('a','100','10','15'),f2=trip('b','300','20','30');
const fuel=fuelHistorySummary([f1,f2,f1,{kind:'running',id:'ignored',data:{cost:'1000'}}]);
assert.equal(fuel.included,2);assert.equal(fuel.duplicates,1);assert.equal(fuel.miles,400);assert.equal(fuel.litres,30);assert.equal(fuel.pence,4500);assert.equal(fuel.pencePerMile,11.25);
assert.ok(Math.abs(fuel.mpg-400*4.54609/30)<1e-9);
assert.notEqual(fuel.mpg,(100*4.54609/10+300*4.54609/20)/2);
assert.equal(fuelHistorySummary([f1,trip('a','20','10','15'),f2]).included,1);
assert.equal(fuelHistorySummary([f1,trip('x','100','20','')]).pencePerMile,null);
assert.equal(fuelHistorySummary([trip('bad','0','10','15')]).review,1);
assert.equal(fuelHistorySummary([]).mpg,null);
console.log('Combined fuel efficiency weights actual logged distance and volume, isolates conflicting IDs and unknown costs.');
let seed=20270101;
const rng=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
for(let i=0;i<300;i++){
 const trips=Array.from({length:2+rng(15)},(_,j)=>({id:String(j),m:1+rng(10000),l:1+rng(1000),p:rng(50000)}));
 const entries=trips.map(t=>trip(t.id,String(t.m/10),String(t.l/10),String(t.p/100)));
 const sum=key=>trips.reduce((total,t)=>total+t[key],0);
 const result=fuelHistorySummary(entries);
 assert.equal(result.included,trips.length);assert.equal(result.pence,sum('p'));
 assert(Math.abs(result.mpg-(sum('m')/sum('l')*4.54609))<1e-8);
 assert(Math.abs(result.pencePerMile-sum('p')/(sum('m')/10))<1e-8);
}
console.log('300 generated independent trip history totals passed.');
